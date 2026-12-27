export interface BenchTask {
	id: string;
	category: "terminal" | "desktop" | "compaction" | "hammer";
	title: string;
	/** Set true if the task uses the virtual X11 desktop (DISPLAY=:99). Defaults to category === "desktop". */
	isDesktop?: boolean;
	/** Task prompt given to the agent. */
	prompt: string;
	/** Bash script run inside the fresh container before the agent starts. */
	setupScript: string;
	/** Bash script run inside the container after the agent finishes (exit 0 = PASS). */
	verifyScript: string;
	defaultMaxTurns: number;
	defaultMaxDollars: number;
	/**
	 * Optional simulated context window cap (tokens) enforced equally across all harnesses:
	 * - pi-control configures Pi's model contextWindow to this cap so built-in auto-compaction triggers naturally.
	 * - pi-freehand-* configures the same contextWindow so the [freehand] meter shows pressure, and bench-guard aborts if a request exceeds the cap.
	 */
	contextWindowCap?: number;
}
