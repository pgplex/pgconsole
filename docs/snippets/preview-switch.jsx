export const PreviewSwitch = () => (
  <fieldset aria-label="Preview pgconsole">
    <label>
      <input type="radio" name="preview" value="human" defaultChecked />
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M2 4l6 6-6 6M10 16h8" />
      </svg>
      SQL editor
    </label>
    <label>
      <input type="radio" name="preview" value="agent" />
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="M10 7v3m-3 2 3-2 3 2" />
        <circle cx="10" cy="4" r="3" />
        <circle cx="5" cy="14" r="3" />
        <circle cx="15" cy="14" r="3" />
      </svg>
      MCP server
    </label>
  </fieldset>
)
