/** Current app theme state and its user-facing control. */
interface ThemeState {
	/** Whether dark mode is currently active. */
	readonly isDarkMode: boolean;
	/** Toggles the shown theme and persists that explicit choice when storage is available.
	 * @throws {DOMException} If writing the new theme preference to storage fails.
	 */
	toggle(): void;
}

export default ThemeState;
