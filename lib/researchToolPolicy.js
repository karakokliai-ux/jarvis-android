// Keep research behavior explicit and testable: a research specialist must
// invoke Groq's built-in browser search and request source citations.
export function researchToolOptions() {
  return {
    citation_options: "enabled",
    tool_choice: "required",
    tools: [{ type: "browser_search" }]
  };
}
