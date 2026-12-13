# Leaf Terminal AI

A terminal-style, static chatbot website.

## Commands

| Command | Function |
| --- | --- |
| `help` | Command overview |
| `learn` | Save question and answer |
| `knowledge` | Show all entries |
| `search <term>` | Search the knowledge base |
| `edit <number>` | Edit an entry's answer |
| `delete <number>` | Delete an entry |
| `clear` | Clear the terminal |
| `info` | Information about Leaf


*(Note: The command names themselves—such as `help`, `learn`, etc.—are kept in German to match the underlying application code.)*

You can also ask questions directly. Leaf will then search for a similar stored question text.

## Storage and Limitations

* Knowledge is stored in this browser's `localStorage`.
* It persists across future visits on the same browser/device.
* It is not synchronized between visitors or devices.
* Clearing browser data can delete Leaf's stored knowledge.
* Leaf is currently a simple example-based chatbot, not a neural language model. It stores examples and searches for similar questions.
