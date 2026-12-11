# ChatGPT Conversation to PDF

A userscript for retrieving, previewing, and exporting ChatGPT conversations as PDF documents.

ChatGPT Conversation to PDF lets you review a conversation, choose which messages to include, and save the result as a PDF through your browser's print dialog.

## Features

- **Conversation retrieval:** Retrieve the currently open ChatGPT conversation.
- **Preview:** Review the conversation before exporting.
- **Selective export:** Choose which messages to include in the PDF.
- **Document options:** Configure available document details, such as the title, date, and message index.
- **Fallback retrieval:** Uses alternative retrieval methods when the preferred method is unavailable.
- **Local settings:** Keeps the script's settings in your browser.

## Installation

### Requirements

- A desktop browser that supports userscripts.
- [Violentmonkey](https://violentmonkey.github.io/) or [Tampermonkey](https://www.tampermonkey.net/).
- Access to [ChatGPT](https://chatgpt.com/).

### Install

1. Install Violentmonkey or Tampermonkey in your browser.
2. Open the [userscript source](https://raw.githubusercontent.com/PenguinSoupX/chatgpt-conversation-to-pdf/master/chatgpt-conversation-pdf.user.js).
3. Your userscript manager should detect the script.
4. Choose **Install**.
5. Open or refresh [ChatGPT](https://chatgpt.com/).

## Usage

1. Open the ChatGPT conversation you want to export.
2. Open the ChatGPT Conversation to PDF interface.
3. Retrieve the conversation and wait for the preview to load.
4. Select or deselect messages according to what you want to include.
5. Review the document options and preview.
6. Start the export.
7. In the browser's print dialog, choose **Save as PDF** as the destination.

## Compatibility

This userscript is designed to run on `https://chatgpt.com/*`.

It relies on ChatGPT's web interface and internal conversation endpoints. Changes to ChatGPT's page structure or backend behaviour may affect conversation retrieval or other features.

Some rich content, attachments, and complex formatting may not be reproduced exactly in the exported PDF. The script exports the conversation branch it retrieves and does not guarantee that alternate or regenerated responses will be included.

Large conversations may take longer to retrieve, preview, and print.

## Privacy

The script is designed to run locally in your browser on ChatGPT pages. PDF generation uses the browser's print functionality and does not require uploading your conversation to a separate PDF service.

As with any userscript, install it only from a source you trust and review the code if you have concerns.

## Repository

[PenguinSoupX/chatgpt-conversation-to-pdf](https://github.com/PenguinSoupX/chatgpt-conversation-to-pdf)

## Disclaimer

This is an independent community project and is not affiliated with, endorsed by, or maintained by OpenAI.

Use at your own discretion.
