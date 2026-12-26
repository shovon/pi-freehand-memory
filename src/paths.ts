import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { SidecarPaths } from "./types.ts";

let atomicCounter = 0;

export function sha256(content: string): string {
	return createHash("sha256").update(content, "utf8").digest("hex");
}

export function sanitizeSessionId(sessionId: string): string {
	const cleaned = sessionId.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "_");
	return cleaned.length > 0 ? cleaned.slice(0, 128) : "ephemeral";
}

export function resolveSidecarPaths(
	sessionDir: string | undefined,
	sessionId: string,
	isPersisted: boolean,
): SidecarPaths {
	const safeId = sanitizeSessionId(sessionId);
	const isEphemeral = !isPersisted || !sessionDir;
	const dir = isEphemeral
		? join(tmpdir(), `pi-freehand-memory-${safeId}`)
		: join(sessionDir, ".freehand", safeId);

	return {
		dir,
		transcriptPath: join(dir, "transcript.json"),
		lastGoodPath: join(dir, "transcript.last_good.json"),
		isEphemeral,
	};
}

export function ensureDirSecure(dir: string): void {
	if (!existsSync(dir)) {
		mkdirSync(dir, { recursive: true, mode: 0o700 });
	}
	try {
		chmodSync(dir, 0o700);
	} catch {
		// Best-effort on filesystems that ignore POSIX modes.
	}
}

export function writeFileAtomic(filePath: string, content: string): void {
	const dir = dirname(filePath);
	ensureDirSecure(dir);
	const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${++atomicCounter}`;
	writeFileSync(tmpPath, content, { encoding: "utf8", mode: 0o600 });
	renameSync(tmpPath, filePath);
	try {
		chmodSync(filePath, 0o600);
	} catch {
		// Best-effort.
	}
}

export function readFileWithHash(filePath: string): { exists: true; content: string; hash: string } | { exists: false } {
	if (!existsSync(filePath)) {
		return { exists: false };
	}
	try {
		const content = readFileSync(filePath, "utf8");
		return { exists: true, content, hash: sha256(content) };
	} catch {
		return { exists: false };
	}
}

export function cleanupEphemeralDir(paths: SidecarPaths): void {
	if (!paths.isEphemeral) return;
	try {
		rmSync(paths.dir, { recursive: true, force: true });
	} catch {
		// Ignore cleanup errors during shutdown.
	}
}
