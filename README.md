# ChatGPT Conversation to PDF

A userscript that retrieves ChatGPT conversations, lets you preview and selectively choose messages, and exports the result as a PDF using your browser's print dialog.

## Features

- Retrieve the currently open ChatGPT conversation.
- Preview the conversation before exporting.
- Select which messages to include in the PDF.
- Configure document options such as the title, date, and message index.
- Use available conversation data first, with fallback retrieval methods when needed.
- Keep the script's settings locally in your browser.

## Requirements

- A desktop browser that supports userscript extensions.
- A userscript manager such as [Tampermonkey](https://www.tampermonkey.net/).
- Access to [ChatGPT](https://chatgpt.com/).

## Installation

1. Install Tampermonkey (or another compatible userscript manager).
2. Open the userscript file: [chatgpt-conversation-pdf.user.js](https://raw.githubusercontent.com/PenguinSoupX/chatgpt-conversation-to-pdf/master/chatgpt-conversation-pdf.user.js).
3. Your userscript manager should offer to install it. Review the script and confirm.
4. Open or reload [ChatGPT](https://chatgpt.com/).

## Usage

1. Open the ChatGPT conversation you want to export.
2. Open the userscript's on-page interface.
3. Retrieve the conversation and wait for the preview to be prepared.
4. Select or deselect messages as required.
5. Review the document options and preview.
6. Start the export. In the browser print dialog, choose **Save as PDF** as the destination.

The exact appearance of the interface and browser print dialog may vary by browser and userscript manager.

## Notes and limitations

- The script is designed for `https://chatgpt.com/*`.
- It relies on ChatGPT's page structure and internal conversation endpoints. Changes to ChatGPT may affect retrieval or interface behavior.
- The script exports the conversation branch it retrieves; it does not promise to include every alternate or regenerated response.
- Some rich content, attachments, or complex formatting may not be reproduced exactly in the PDF.
- Large conversations may take longer to retrieve, preview, and print.
- PDF creation is handled through the browser's print functionality; the script does not upload your conversation to a separate PDF service.

## Privacy

The script is intended to run locally in your browser on ChatGPT pages. It does not require a third-party service to generate the PDF. As with any userscript, install it only from a source you trust and review the code if you have concerns.

## Version

**Current version: 1.7.1**

The userscript's version is shown in its metadata header.

## Repository

[PenguinSoupX/chatgpt-conversation-to-pdf](https://github.com/PenguinSoupX/chatgpt-conversation-to-pdf)
