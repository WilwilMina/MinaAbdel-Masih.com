/* Limits shared by the chat endpoint (api/chat.js) and the chat widget
   (src/lib/assistant.js, ChatWidget.jsx). One copy, so the browser and the
   server can never disagree about what is allowed. */

// Longest question a visitor may send, and the cut applied to each earlier one.
export const MAX_MESSAGE_CHARS = 500

// How many of the visitor's earlier questions travel with a new one.
export const MAX_HISTORY_TURNS = 6
