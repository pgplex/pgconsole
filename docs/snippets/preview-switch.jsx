export const PreviewSwitch = () => (
  <fieldset aria-label="Preview pgconsole">
    <label>
      <input type="radio" name="preview" value="human" defaultChecked />
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="5.5" cy="4" r="2.5" />
        <circle cx="12" cy="6" r="2" />
        <path d="M.5 14a5 5 0 0 1 10 0H.5Zm9-3a3.5 3.5 0 0 1 6 3h-5" />
      </svg>
      Human
    </label>
    <label>
      <input type="radio" name="preview" value="agent" />
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
        <rect x="2.5" y="4" width="11" height="10" rx="2" />
        <path d="M8 4V1M5.5 7v2m5-2v2M6 11h4M.5 8h2m11 0h2" />
      </svg>
      Agent
    </label>
  </fieldset>
)
