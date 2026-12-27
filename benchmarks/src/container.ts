import { execFile } from "node:child_process";
import { mkdirSync } from "node:fs";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export interface ExecResult {
	output: string;
	exitCode: number;
	timedOut: boolean;
}

const MAX_OUTPUT_CHARS = 250_000;

function clipOutput(text: string): string {
	if (text.length <= MAX_OUTPUT_CHARS) return text;
	const head = text.slice(0, MAX_OUTPUT_CHARS / 2);
	const tail = text.slice(-MAX_OUTPUT_CHARS / 2);
	return `${head}\n... [truncated ${text.length - MAX_OUTPUT_CHARS} chars] ...\n${tail}`;
}

export interface DockerContainerOptions {
	image: string;
	containerName: string;
	sessionDirHost: string;
	extensionRepoHost: string;
	exposeVncPort?: number;
}

export class DockerTaskContainer {
	readonly workDir = "/workspace";
	readonly sessionDirHost: string;
	readonly sessionDirAgent = "/session";
	readonly extensionDirAgent = "/opt/pi-freehand-memory";
	readonly containerName: string;
	private readonly image: string;
	private readonly extensionRepoHost: string;
	private readonly exposeVncPort?: number;
	private started = false;

	constructor(opts: DockerContainerOptions) {
		this.image = opts.image;
		this.containerName = opts.containerName;
		this.sessionDirHost = opts.sessionDirHost;
		this.extensionRepoHost = opts.extensionRepoHost;
		this.exposeVncPort = opts.exposeVncPort;
	}

	async start(): Promise<void> {
		mkdirSync(this.sessionDirHost, { recursive: true });
		await execFileAsync("docker", ["rm", "-f", this.containerName]).catch(() => {});

		const args = [
			"run",
			"-d",
			"--name",
			this.containerName,
			"--shm-size=1g",
			"-v",
			`${this.sessionDirHost}:/session`,
			"-v",
			`${this.extensionRepoHost}:${this.extensionDirAgent}:ro`,
			"-w",
			this.workDir,
		];
		if (this.exposeVncPort) {
			args.push("-p", `127.0.0.1:${this.exposeVncPort}:6080`);
		}
		args.push(this.image);

		await execFileAsync("docker", args, { maxBuffer: 4_000_000 });
		this.started = true;

		// Wait briefly for Xvfb :99 to be ready inside the container.
		await this.runInternalScript(
			`for i in $(seq 1 30); do xdpyinfo -display :99 >/dev/null 2>&1 && exit 0; sleep 0.2; done; exit 0`,
			15,
		);
	}

	async runInternalScript(
		script: string,
		timeoutSec = 120,
		extraEnv: Record<string, string> = {},
	): Promise<ExecResult> {
		const envArgs: string[] = [];
		for (const [k, v] of Object.entries(extraEnv)) {
			envArgs.push("-e", `${k}=${v}`);
		}
		const args = [
			"exec",
			"-e",
			"DISPLAY=:99",
			"-e",
			"HOME=/workspace",
			...envArgs,
			"-w",
			this.workDir,
			this.containerName,
			"timeout",
			"-k",
			"5",
			String(timeoutSec),
			"bash",
			"-c",
			script,
		];
		try {
			const { stdout, stderr } = await execFileAsync("docker", args, {
				timeout: (timeoutSec + 10) * 1000,
				maxBuffer: 16_000_000,
			});
			return { output: clipOutput(stdout + stderr), exitCode: 0, timedOut: false };
		} catch (err) {
			const e = err as {
				stdout?: string;
				stderr?: string;
				code?: number | string;
				killed?: boolean;
			};
			const exitCode = typeof e.code === "number" ? e.code : 1;
			const timedOut = exitCode === 124 || Boolean(e.killed);
			const raw = `${e.stdout ?? ""}${e.stderr ?? ""}`;
			const suffix = timedOut ? `(stopped after ${timeoutSec}s)` : `(exit ${exitCode})`;
			return {
				output: clipOutput(`${raw}${raw && !raw.endsWith("\n") ? "\n" : ""}${suffix}`),
				exitCode,
				timedOut,
			};
		}
	}

	async stop(): Promise<void> {
		if (!this.started) return;
		await execFileAsync("docker", ["rm", "-f", this.containerName]).catch(() => {});
		this.started = false;
	}
}
