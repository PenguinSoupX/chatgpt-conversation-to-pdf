
// ==UserScript==
// @name         ChatGPT Conversation to PDF
// @namespace    chatgpt-conversation-pdf
// @version      1.7.2
// @description  Retrieve, preview, selectively export and save ChatGPT conversations as PDF documents.
// @match        https://chatgpt.com/*
// @grant        none
// @updateURL    https://raw.githubusercontent.com/PenguinSoupX/chatgpt-conversation-to-pdf/master/chatgpt-conversation-pdf.user.js
// @downloadURL  https://raw.githubusercontent.com/PenguinSoupX/chatgpt-conversation-to-pdf/master/chatgpt-conversation-pdf.user.js
// ==/UserScript==

(() => {
    'use strict';

    if (window.__chatGPTPDFInstalled) return;
    window.__chatGPTPDFInstalled = true;

    const STORAGE_KEY = 'chatgpt-pdf-settings';

    const defaults = {
        title: true,
        date: true,
        index: true
    };

    let settings = { ...defaults };
    let scannedMessages = null;
    let conversationTitle = null;
    let isScanning = false;
    let previewOpen = false;

    // Individual message selection is stored by message index.
    let selectedMessageIndexes = new Set();

    try {
        settings = {
            ...defaults,
            ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
        };
    } catch (e) {}

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const $ = id => document.getElementById(id);

    // ----------------------------------------
    // STYLES
    // ----------------------------------------

    const style = document.createElement('style');

    style.textContent = `
        #chatpdf-bubble, #chatpdf-panel, #chatpdf-preview {
            font-family:Arial,Helvetica,sans-serif !important;
            box-sizing:border-box !important;
        }

        #chatpdf-bubble {
            position:fixed !important;
            bottom:25px !important;
            right:22px !important;
            width:55px !important;
            height:55px !important;
            border-radius:50% !important;
            background:#2d2d2d !important;
            color:#8ab4f8 !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            cursor:pointer !important;
            z-index:999999 !important;
            border:1px solid #555 !important;
            box-shadow:0 4px 15px rgba(0,0,0,.4) !important;
            user-select:none !important;
            transition:transform .2s,background .2s !important;
        }

        #chatpdf-bubble:hover {
            transform:scale(1.08) !important;
            background:#383838 !important;
        }

        #chatpdf-bubble svg {
            width:25px;height:25px;stroke:#8ab4f8;
        }

        #chatpdf-panel {
            position:fixed !important;
            bottom:92px !important;
            right:25px !important;
            width:380px !important;
            max-width:calc(100vw - 30px) !important;
            height:min(85vh,850px) !important;
            max-height:min(85vh,850px) !important;
            overflow-y:auto !important;
            background:#171717 !important;
            color:#eee !important;
            border:1px solid #444 !important;
            border-radius:13px !important;
            box-shadow:0 8px 35px rgba(0,0,0,.55) !important;
            z-index:999998 !important;
            padding:19px !important;
            display:none !important;
            box-sizing:border-box !important;
            scrollbar-width:thin;
            scrollbar-color:#555 #202020;
        }

        #chatpdf-panel * { box-sizing:border-box !important; }
        #chatpdf-panel.open { display:block !important; }

        #chatpdf-panel .pdf-header {
            display:flex !important;
            justify-content:space-between !important;
            align-items:center !important;
            margin-bottom:17px !important;
            padding-bottom:14px !important;
            border-bottom:1px solid #383838 !important;
        }

        #chatpdf-panel .pdf-heading {
            display:flex;align-items:center;gap:11px;
        }

        #chatpdf-panel .pdf-heading-icon {
            width:38px;height:38px;border-radius:9px;
            background:#233c59;display:flex;
            align-items:center;justify-content:center;flex-shrink:0;
        }

        #chatpdf-panel .pdf-heading-icon svg {
            width:21px;height:21px;stroke:#8ab4f8;
        }

        #chatpdf-panel .pdf-heading-text { min-width:0; }

        #chatpdf-panel h3 {
            margin:0 !important;color:#eee !important;
            font-size:17px !important;font-weight:650 !important;
            line-height:1.35 !important;
        }

        #chatpdf-panel .pdf-subtitle {
            font-size:11px;color:#999;margin-top:3px;
        }

        #chatpdf-panel .pdf-close {
            width:31px !important;height:31px !important;
            display:flex !important;align-items:center !important;
            justify-content:center !important;border:none !important;
            border-radius:7px !important;background:transparent !important;
            color:#999 !important;font-size:23px !important;
            cursor:pointer !important;padding:0 !important;
            flex-shrink:0 !important;
        }

        #chatpdf-panel .pdf-close:hover {
            background:#333 !important;color:white !important;
        }

        #chatpdf-panel .pdf-overview {
            background:#202020 !important;border:1px solid #383838 !important;
            border-radius:10px !important;padding:13px !important;
            margin-bottom:17px !important;
        }

        #chatpdf-panel .pdf-overview-top {
            display:flex;justify-content:space-between;
            align-items:center;margin-bottom:12px;
        }

        #chatpdf-panel .pdf-overview-heading {
            font-size:12px;color:#bbb;font-weight:600;
        }

        #chatpdf-panel .pdf-ready {
            display:flex;align-items:center;gap:5px;
            font-size:11px;color:#83c995;
        }

        #chatpdf-panel .pdf-ready-dot {
            width:7px;height:7px;border-radius:50%;background:#70c68a;
        }

        #chatpdf-panel .pdf-stats {
            display:grid;grid-template-columns:1fr 1fr;gap:9px;
        }

        #chatpdf-panel .pdf-stat {
            background:#292929;border:1px solid #414141;
            border-radius:8px;padding:10px 11px;min-width:0;
        }

        #chatpdf-panel .pdf-stat-number {
            font-size:25px;font-weight:700;color:#8ab4f8;
            line-height:1.2;margin-bottom:4px;font-variant-numeric:tabular-nums;
        }

        #chatpdf-panel .pdf-stat-label {
            color:#aaa;font-size:11px;line-height:1.4;
        }

        #chatpdf-panel .pdf-conversation {
            margin-top:11px;padding-top:10px;border-top:1px solid #3b3b3b;
        }

        #chatpdf-panel .pdf-conversation-label {
            color:#888;font-size:10px;text-transform:uppercase;
            letter-spacing:.6px;margin-bottom:5px;
        }

        #chatpdf-panel .pdf-conversation-title {
            color:#eee;font-size:12px;line-height:1.5;overflow-wrap:anywhere;
        }

        #chatpdf-panel .pdf-overview-note {
            color:#888;font-size:10px;margin-top:8px;line-height:1.5;
        }

        #chatpdf-panel .pdf-section {
            margin:17px 0 !important;padding-bottom:14px !important;
            border-bottom:1px solid #383838 !important;
        }

        #chatpdf-panel .pdf-label {
            display:flex !important;align-items:center !important;
            gap:7px !important;color:#eee !important;
            font-weight:600 !important;font-size:13px !important;
            margin-bottom:11px !important;
        }

        #chatpdf-panel .pdf-label svg {
            width:15px;height:15px;stroke:#8ab4f8;
        }

        #chatpdf-panel label.pdf-option {
            display:flex !important;align-items:center !important;
            gap:10px !important;font-size:13px !important;
            line-height:1.4 !important;color:#ddd !important;
            margin:11px 0 !important;cursor:pointer !important;
            user-select:none !important;
        }

        #chatpdf-panel input[type="checkbox"] {
            appearance:none !important;-webkit-appearance:none !important;
            width:17px !important;height:17px !important;
            min-width:17px !important;min-height:17px !important;
            margin:0 !important;padding:0 !important;
            border:1px solid #777 !important;border-radius:4px !important;
            background:#252525 !important;cursor:pointer !important;
            position:relative !important;flex-shrink:0 !important;
        }

        #chatpdf-panel input[type="checkbox"]:checked {
            background:#3476bd !important;border-color:#5599e8 !important;
        }

        #chatpdf-panel input[type="checkbox"]:checked::after {
            content:"" !important;position:absolute !important;
            left:5px !important;top:1px !important;width:5px !important;
            height:9px !important;border:solid white !important;
            border-width:0 2px 2px 0 !important;
            transform:rotate(45deg) !important;
        }

        #chatpdf-panel input[type="checkbox"]:focus-visible {
            outline:2px solid #8ab4f8 !important;outline-offset:3px !important;
        }

        #chatpdf-panel label.pdf-option:hover { color:white !important; }

        #chatpdf-panel .pdf-scan,
        #chatpdf-panel .pdf-export,
        #chatpdf-panel .pdf-preview-toggle {
            width:100% !important;padding:11px !important;
            border-radius:8px !important;font-size:13px !important;
            font-weight:600 !important;cursor:pointer !important;
            display:flex !important;align-items:center !important;
            justify-content:center !important;gap:9px !important;
        }

        #chatpdf-panel .pdf-scan {
            background:#292929 !important;color:#8ab4f8 !important;
            border:1px solid #52769b !important;
        }

        #chatpdf-panel .pdf-scan:hover { background:#343f4b !important; }

        #chatpdf-panel .pdf-preview-toggle {
            margin-top:9px !important;
            background:#202d3b !important;color:#8ab4f8 !important;
            border:1px solid #45688e !important;
        }

        #chatpdf-panel .pdf-preview-toggle:hover {
            background:#293d52 !important;
        }

        #chatpdf-panel .pdf-preview-toggle.active {
            background:#294766 !important;border-color:#5599e8 !important;
        }

        #chatpdf-panel .pdf-preview-toggle:disabled {
            opacity:.45 !important;cursor:not-allowed !important;
        }

        #chatpdf-panel .pdf-scan:disabled,
        #chatpdf-panel .pdf-export:disabled {
            opacity:.55 !important;cursor:wait !important;
        }

        #chatpdf-panel .pdf-scan svg,
        #chatpdf-panel .pdf-preview-toggle svg {
            width:17px;height:17px;stroke:#8ab4f8;
        }

        #chatpdf-panel .pdf-progress {
            display:none;margin-top:12px;
        }

        #chatpdf-panel .pdf-progress.visible { display:block; }

        #chatpdf-panel .pdf-progress-text {
            display:flex;justify-content:space-between;
            color:#aaa;font-size:11px;margin-bottom:7px;
        }

        #chatpdf-panel .pdf-progress-track {
            height:7px;background:#333;border-radius:10px;overflow:hidden;
        }

        #chatpdf-panel .pdf-progress-fill {
            width:0%;height:100%;background:#5599e8;
            border-radius:10px;transition:width .2s;
        }

        #chatpdf-panel .pdf-export {
            padding:12px !important;background:#245a91 !important;
            color:white !important;border:1px solid #3978b5 !important;
            transition:background .2s !important;
        }

        #chatpdf-panel .pdf-export:hover { background:#2f70ad !important; }

        #chatpdf-panel .pdf-export svg {
            width:17px;height:17px;stroke:white;
        }

        #chatpdf-panel .pdf-status {
            font-size:11px !important;color:#999 !important;
            margin-top:11px !important;line-height:1.5 !important;
            text-align:center !important;
        }

        /* CONVERSATION PREVIEW */

        #chatpdf-preview {
            position:fixed !important;
            bottom:92px !important;
            right:420px !important;
            width:620px !important;
            max-width:calc(100vw - 440px) !important;
            height:min(85vh,850px) !important;
            max-height:min(85vh,850px) !important;
            background:#171717 !important;
            color:#eee !important;
            border:1px solid #444 !important;
            border-radius:13px !important;
            box-shadow:0 8px 35px rgba(0,0,0,.55) !important;
            z-index:999997 !important;
            display:none !important;
            flex-direction:column !important;
            overflow:hidden !important;
        }

        #chatpdf-preview.open { display:flex !important; }
        #chatpdf-preview * { box-sizing:border-box !important; }

        #chatpdf-preview .preview-header {
            display:flex !important;align-items:center !important;
            justify-content:space-between !important;gap:12px !important;
            padding:15px 17px !important;
            border-bottom:1px solid #383838 !important;
            flex-shrink:0 !important;background:#1c1c1c !important;
        }

        #chatpdf-preview .preview-heading { min-width:0 !important; }

        #chatpdf-preview .preview-title {
            font-size:15px !important;font-weight:650 !important;
            color:#eee !important;line-height:1.4 !important;
        }

        #chatpdf-preview .preview-subtitle {
            color:#999 !important;font-size:11px !important;margin-top:3px !important;
        }

        #chatpdf-preview .preview-close {
            width:30px !important;height:30px !important;
            border:0 !important;border-radius:7px !important;
            background:transparent !important;color:#999 !important;
            font-size:22px !important;cursor:pointer !important;flex-shrink:0 !important;
        }

        #chatpdf-preview .preview-close:hover {
            background:#333 !important;color:white !important;
        }

        #chatpdf-preview .preview-toolbar {
            display:flex !important;align-items:center !important;
            justify-content:space-between !important;gap:10px !important;
            padding:10px 15px !important;background:#1b1b1b !important;
            border-bottom:1px solid #333 !important;flex-shrink:0 !important;
            flex-wrap:wrap !important;
        }

        #chatpdf-preview .preview-tools {
            display:flex !important;gap:7px !important;flex-wrap:wrap !important;
        }

        #chatpdf-preview .preview-tool {
            border:1px solid #454545 !important;border-radius:6px !important;
            padding:6px 9px !important;background:#292929 !important;
            color:#ccc !important;font-size:10px !important;cursor:pointer !important;
        }

        #chatpdf-preview .preview-tool:hover {
            background:#383838 !important;color:white !important;
        }

        #chatpdf-preview .preview-count {
            color:#999 !important;font-size:10px !important;white-space:nowrap !important;
        }

        #chatpdf-preview .preview-content {
            flex:1 !important;min-height:0 !important;overflow-y:auto !important;
            padding:15px !important;scrollbar-width:thin !important;
            scrollbar-color:#555 #202020 !important;
        }

        #chatpdf-preview .preview-empty {
            text-align:center !important;color:#999 !important;
            font-size:13px !important;padding:35px 15px !important;line-height:1.6 !important;
        }

        #chatpdf-preview .preview-message {
            border:1px solid #393939 !important;border-radius:9px !important;
            margin-bottom:12px !important;overflow:hidden !important;background:#202020 !important;
        }

        #chatpdf-preview .preview-message.user {
            background:#222a33 !important;border-color:#3d4c5c !important;
        }

        #chatpdf-preview .preview-message.assistant { background:#202020 !important; }

        #chatpdf-preview .preview-message-top {
            display:flex !important;align-items:stretch !important;
            gap:0 !important;
        }

        #chatpdf-preview .preview-select {
            display:flex !important;align-items:center !important;
            justify-content:center !important;padding:0 0 0 12px !important;
            flex-shrink:0 !important;cursor:pointer !important;
        }

        #chatpdf-preview input.preview-checkbox {
            appearance:none !important;-webkit-appearance:none !important;
            width:17px !important;height:17px !important;
            min-width:17px !important;min-height:17px !important;
            margin:0 !important;padding:0 !important;
            border:1px solid #777 !important;border-radius:4px !important;
            background:#252525 !important;cursor:pointer !important;
            position:relative !important;
        }

        #chatpdf-preview input.preview-checkbox:checked {
            background:#3476bd !important;border-color:#5599e8 !important;
        }

        #chatpdf-preview input.preview-checkbox:checked::after {
            content:"" !important;position:absolute !important;
            left:5px !important;top:1px !important;width:5px !important;
            height:9px !important;border:solid white !important;
            border-width:0 2px 2px 0 !important;
            transform:rotate(45deg) !important;
        }

        #chatpdf-preview input.preview-checkbox:focus-visible {
            outline:2px solid #8ab4f8 !important;outline-offset:3px !important;
        }

        #chatpdf-preview .preview-message-header {
            flex:1 !important;min-width:0 !important;
            display:flex !important;align-items:center !important;
            justify-content:space-between !important;gap:10px !important;
            padding:11px 13px !important;border:0 !important;
            background:transparent !important;color:#eee !important;
            text-align:left !important;cursor:pointer !important;font-size:12px !important;
        }

        #chatpdf-preview .preview-message-header:hover {
            background:rgba(255,255,255,.035) !important;
        }

        #chatpdf-preview .preview-role {
            display:flex !important;align-items:center !important;
            gap:9px !important;font-weight:650 !important;
        }

        #chatpdf-preview .preview-number {
            font-size:10px !important;color:#888 !important;font-weight:400 !important;
        }

        #chatpdf-preview .preview-state {
            color:#999 !important;font-size:10px !important;white-space:nowrap !important;
        }

        #chatpdf-preview .preview-arrow {
            display:inline-block !important;margin-left:5px !important;
            transition:transform .15s !important;
        }

        #chatpdf-preview .preview-message.expanded .preview-arrow {
            transform:rotate(180deg) !important;
        }

        #chatpdf-preview .preview-message-body {
            display:none !important;padding:12px 14px 15px !important;
            border-top:1px solid #383838 !important;color:#ddd !important;
            font-size:12px !important;line-height:1.65 !important;overflow-wrap:anywhere !important;
        }

        #chatpdf-preview .preview-message.expanded .preview-message-body {
            display:block !important;
        }

        #chatpdf-preview .preview-message.user .preview-message-body {
            border-top-color:#3d4c5c !important;
        }

        #chatpdf-preview .preview-message-body p { margin:7px 0 !important; }

        #chatpdf-preview .preview-message-body h1,
        #chatpdf-preview .preview-message-body h2,
        #chatpdf-preview .preview-message-body h3,
        #chatpdf-preview .preview-message-body h4 {
            color:#eee !important;margin:13px 0 7px !important;line-height:1.4 !important;
        }

        #chatpdf-preview .preview-message-body ul,
        #chatpdf-preview .preview-message-body ol {
            padding-left:23px !important;margin:8px 0 !important;
        }

        #chatpdf-preview .preview-message-body li { margin:4px 0 !important; }

        #chatpdf-preview .preview-message-body table {
            width:100% !important;border-collapse:collapse !important;
            margin:10px 0 !important;font-size:11px !important;
        }

        #chatpdf-preview .preview-message-body th,
        #chatpdf-preview .preview-message-body td {
            border:1px solid #484848 !important;padding:6px !important;
            text-align:left !important;vertical-align:top !important;
        }

        #chatpdf-preview .preview-message-body th { background:#303030 !important; }

        #chatpdf-preview .preview-message-body pre {
            background:#151515 !important;padding:11px !important;
            border-radius:6px !important;overflow-x:auto !important;white-space:pre-wrap !important;
        }

        #chatpdf-preview .preview-message-body code {
            font-family:Consolas,monospace !important;font-size:11px !important;
            background:#303030 !important;border-radius:3px !important;padding:1px 3px !important;
        }

        #chatpdf-preview .preview-message-body pre code {
            background:transparent !important;padding:0 !important;
        }

        #chatpdf-preview .preview-message-body blockquote {
            border-left:3px solid #6685a6 !important;margin:10px 0 !important;
            padding-left:12px !important;color:#bbb !important;
        }

        #chatpdf-preview .preview-message-body a {
            color:#8ab4f8 !important;overflow-wrap:anywhere !important;
        }

        #chatpdf-preview .preview-message-body hr {
            border:0 !important;border-top:1px solid #444 !important;margin:12px 0 !important;
        }

        #chatpdf-preview .preview-footer {
            flex-shrink:0 !important;padding:10px 15px !important;
            border-top:1px solid #383838 !important;background:#1c1c1c !important;
            color:#999 !important;font-size:10px !important;text-align:center !important;
        }

        @media(max-width:850px) {
            #chatpdf-preview {
                right:10px !important;bottom:85px !important;
                width:calc(100vw - 20px) !important;max-width:none !important;
                height:min(85vh,850px) !important;
                max-height:min(85vh,850px) !important;
                z-index:1000000 !important;
            }

            #chatpdf-panel {
                right:10px !important;bottom:85px !important;
                width:calc(100vw - 20px) !important;
                height:min(85vh,850px) !important;
                max-height:min(85vh,850px) !important;
            }

            #chatpdf-bubble { right:16px !important;bottom:16px !important; }
        }
    `;

    document.head.appendChild(style);

    // ----------------------------------------
    // FLOATING BUTTON
    // ----------------------------------------

    const bubble = document.createElement('div');
    bubble.id = 'chatpdf-bubble';
    bubble.title = 'Export conversation to PDF';
    bubble.setAttribute('role', 'button');
    bubble.setAttribute('aria-label', 'Open PDF exporter');

    bubble.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <path d="M14 2v6h6"/>
            <path d="M8 13h8"/>
            <path d="M8 17h8"/>
        </svg>
    `;

    document.body.appendChild(bubble);

    // ----------------------------------------
    // CONTROL PANEL
    // ----------------------------------------

    const panel = document.createElement('div');
    panel.id = 'chatpdf-panel';

    panel.innerHTML = `
        <div class="pdf-header">
            <div class="pdf-heading">
                <div class="pdf-heading-icon">
                    <svg viewBox="0 0 24 24" fill="none"
                         stroke="currentColor" stroke-width="1.8"
                         stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                        <path d="M14 2v6h6"/>
                        <path d="M8 13h8"/>
                        <path d="M8 17h8"/>
                    </svg>
                </div>
                <div class="pdf-heading-text">
                    <h3>Conversation to PDF</h3>
                    <div class="pdf-subtitle">Export your ChatGPT conversation</div>
                </div>
            </div>
            <button class="pdf-close" id="chatpdf-close"
                    title="Minimize panel" aria-label="Close panel">×</button>
        </div>

        <div class="pdf-overview">
            <div class="pdf-overview-top">
                <span class="pdf-overview-heading">Export overview</span>
                <span class="pdf-ready">
                    <span class="pdf-ready-dot"></span>
                    <span id="chatpdf-ready-text">Ready</span>
                </span>
            </div>

            <div class="pdf-stats">
                <div class="pdf-stat">
                    <div class="pdf-stat-number" id="chatpdf-count">0</div>
                    <div class="pdf-stat-label">Messages detected</div>
                </div>
                <div class="pdf-stat">
                    <div class="pdf-stat-number" id="chatpdf-selected">0</div>
                    <div class="pdf-stat-label">Included in PDF</div>
                </div>
            </div>

            <div class="pdf-conversation">
                <div class="pdf-conversation-label">Conversation</div>
                <div class="pdf-conversation-title" id="chatpdf-title">
                    Untitled Conversation
                </div>
            </div>

            <div class="pdf-overview-note" id="chatpdf-note">
                Retrieve the full conversation before exporting.
            </div>
        </div>

        <div class="pdf-section">
            <span class="pdf-label">
                <svg viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="7"/>
                    <path d="m20 20-4-4"/>
                </svg>
                Full conversation retrieval
            </span>

            <button class="pdf-scan" id="pdf-scan">
                <svg viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="7"/>
                    <path d="m20 20-4-4"/>
                    <path d="M11 8v6M8 11h6"/>
                </svg>
                Retrieve full conversation
            </button>

            <button class="pdf-preview-toggle" id="pdf-preview-toggle" disabled>
                <svg viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                    <path d="M8 4v16"/>
                    <path d="M12 9h6M12 13h6"/>
                </svg>
                Preview conversation
            </button>

            <div class="pdf-progress" id="pdf-progress">
                <div class="pdf-progress-text">
                    <span id="pdf-progress-label">Retrieving...</span>
                    <span id="pdf-progress-percent">0%</span>
                </div>
                <div class="pdf-progress-track">
                    <div class="pdf-progress-fill" id="pdf-progress-fill"></div>
                </div>
            </div>
        </div>

        <div class="pdf-section">
            <span class="pdf-label">
                <svg viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 4h16v16H4z"/>
                    <path d="M8 8h8M8 12h8M8 16h5"/>
                </svg>
                Document options
            </span>
            <label class="pdf-option">
                <input type="checkbox" id="pdf-title-option">
                Include conversation title
            </label>
            <label class="pdf-option">
                <input type="checkbox" id="pdf-date">
                Include export date
            </label>
            <label class="pdf-option">
                <input type="checkbox" id="pdf-index">
                Include clickable index
            </label>
        </div>

        <button class="pdf-export" id="pdf-export">
            <svg viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2"
                 stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 3v12"/>
                <path d="m7 10 5 5 5-5"/>
                <path d="M5 21h14"/>
            </svg>
            Export as PDF
        </button>

        <div class="pdf-status" id="pdf-status">
            Retrieve the conversation, then choose Save as PDF.
        </div>
    `;

    document.body.appendChild(panel);

    // ----------------------------------------
    // PREVIEW PANEL
    // ----------------------------------------

    const previewPanel = document.createElement('div');
    previewPanel.id = 'chatpdf-preview';

    previewPanel.innerHTML = `
        <div class="preview-header">
            <div class="preview-heading">
                <div class="preview-title">Conversation preview</div>
                <div class="preview-subtitle" id="preview-subtitle">
                    Review your retrieved conversation
                </div>
            </div>
            <button class="preview-close" id="preview-close"
                    title="Close preview" aria-label="Close preview">×</button>
        </div>

        <div class="preview-toolbar">
            <div class="preview-tools">
                <button class="preview-tool" id="preview-select-all">
                    Select all
                </button>
                <button class="preview-tool" id="preview-deselect-all">
                    Deselect all
                </button>
                <button class="preview-tool" id="preview-users-only">
                    Users only
                </button>
                <button class="preview-tool" id="preview-assistant-only">
                    ChatGPT only
                </button>
                <button class="preview-tool" id="preview-expand-all">
                    Expand all
                </button>
                <button class="preview-tool" id="preview-collapse-all">
                    Collapse all
                </button>
            </div>
            <div class="preview-count" id="preview-count">0 selected</div>
        </div>

        <div class="preview-content" id="preview-content"></div>

        <div class="preview-footer">
            Select the messages you want in your PDF · Click a message header to expand or collapse it
        </div>
    `;

    document.body.appendChild(previewPanel);

    const controls = {
        title: $('pdf-title-option'),
        date: $('pdf-date'),
        index: $('pdf-index')
    };

    const scanButton = $('pdf-scan');
    const exportButton = $('pdf-export');
    const previewButton = $('pdf-preview-toggle');
    const status = $('pdf-status');

    // ----------------------------------------
    // SETTINGS
    // ----------------------------------------

    Object.entries(controls).forEach(([key, element]) => {
        element.checked = settings[key];

        element.addEventListener('change', () => {
            settings[key] = element.checked;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
            updateInfo();
        });
    });

    // ----------------------------------------
    // MESSAGE SELECTION
    // ----------------------------------------

    function initializeMessageSelection() {
        selectedMessageIndexes = new Set();

        if (!scannedMessages) return;

        scannedMessages.forEach((_, index) => {
            selectedMessageIndexes.add(index);
        });
    }

    function getActiveMessages() {
        return scannedMessages || getMessages();
    }

    function getSelectedMessages() {
        const messages = getActiveMessages();

        return messages.filter((message, index) =>
            selectedMessageIndexes.has(index)
        );
    }

    function updateSelectionCount() {
        const total = getActiveMessages().length;
        const selected = getSelectedMessages().length;

        $('preview-count').textContent =
            `${selected} of ${total} selected`;

        $('chatpdf-selected').textContent = selected;

        return { total, selected };
    }

    function setMessageSelection(index, selected) {
        if (selected) {
            selectedMessageIndexes.add(index);
        } else {
            selectedMessageIndexes.delete(index);
        }

        updateSelectionCount();
        updateInfo();
    }

    function selectMessagesByRole(role) {
        const messages = getActiveMessages();

        selectedMessageIndexes.clear();

        messages.forEach((message, index) => {
            if (role === 'all' || message.role === role) {
                selectedMessageIndexes.add(index);
            }
        });

        renderPreview();
        updateInfo();
    }

    $('preview-select-all').addEventListener('click', () => {
        selectMessagesByRole('all');
    });

    $('preview-deselect-all').addEventListener('click', () => {
        selectMessagesByRole('none');
    });

    $('preview-users-only').addEventListener('click', () => {
        selectMessagesByRole('user');
    });

    $('preview-assistant-only').addEventListener('click', () => {
        selectMessagesByRole('assistant');
    });

    // ----------------------------------------
    // PANEL CONTROLS
    // ----------------------------------------

    bubble.addEventListener('click', () => {
        panel.classList.add('open');
        bubble.style.display = 'none';
        updateInfo();
    });

    $('chatpdf-close').addEventListener('click', () => {
        setPreviewOpen(false);
        panel.classList.remove('open');
        bubble.style.display = 'flex';
    });

    function setPreviewOpen(open) {
        if (open && !scannedMessages) {
            status.textContent = 'Retrieve the conversation before opening the preview.';
            return;
        }

        previewOpen = open;
        previewPanel.classList.toggle('open', open);
        previewButton.classList.toggle('active', open);

        previewButton.innerHTML = open
            ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                    <path d="M8 4v16M12 9h6M12 13h6"/>
               </svg> Hide conversation preview`
            : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="2" y="4" width="20" height="16" rx="2"/>
                    <path d="M8 4v16M12 9h6M12 13h6"/>
               </svg> Preview conversation`;

        if (open) renderPreview();
    }

    previewButton.addEventListener('click', () => {
        setPreviewOpen(!previewOpen);
    });

    $('preview-close').addEventListener('click', () => {
        setPreviewOpen(false);
    });

    // ----------------------------------------
    // CONVERSATION TITLE AND ID
    // ----------------------------------------

    function getTitle() {
        return conversationTitle || 'Untitled Conversation';
    }

    function extractConversationTitle(data) {
        const candidates = [
            data?.title,
            data?.conversation?.title,
            data?.conversation_metadata?.title
        ];

        for (const candidate of candidates) {
            if (typeof candidate === 'string' && candidate.trim()) {
                return candidate.trim();
            }
        }

        return null;
    }

    function getConversationId() {
        return location.pathname.match(/\/c\/([a-f0-9-]{20,})/i)?.[1] || null;
    }

    // ----------------------------------------
    // BACKEND AUTHENTICATION
    // ----------------------------------------

    async function getSession() {
        const response = await fetch('/api/auth/session', {
            credentials: 'same-origin',
            cache: 'no-store'
        });

        if (!response.ok) {
            throw new Error(`Session request failed: HTTP ${response.status}`);
        }

        const session = await response.json();

        if (!session.accessToken) {
            throw new Error('No access token found. Are you logged in?');
        }

        return session;
    }

    async function authenticatedFetch(path, token) {
        const route = path.split('?')[0].replace(
            /[a-f0-9-]{20,}/i,
            '{conversation_id}'
        );

        const response = await fetch(path, {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                'Accept': 'application/json',
                'Authorization': `Bearer ${token}`,
                'X-OpenAI-Target-Path': path.split('?')[0],
                'X-OpenAI-Target-Route': route
            }
        });

        if (!response.ok) {
            const body = await response.text();
            throw new Error(`HTTP ${response.status}: ${body.slice(0, 200)}`);
        }

        return response.json();
    }

    // ----------------------------------------
    // BACKEND CONTENT CONVERSION
    // ----------------------------------------

    function escapeHTML(str) {
        return String(str).replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    function extractMessageText(message) {
        const content = message?.content || {};
        const parts = content.parts || [];
        const output = [];

        parts.forEach(part => {
            if (typeof part === 'string') {
                output.push(part);
                return;
            }

            if (part && typeof part === 'object') {
                if (typeof part.text === 'string') {
                    output.push(part.text);
                } else if (part.content && typeof part.content === 'string') {
                    output.push(part.content);
                } else if (
                    part.content_type === 'image' ||
                    part.asset_pointer ||
                    part.image_url
                ) {
                    output.push('[Image attachment]');
                } else if (part.content_type) {
                    output.push(`[${part.content_type} attachment]`);
                }
            }
        });

        if (!output.length && typeof content.text === 'string') {
            output.push(content.text);
        }

        if (!output.length && typeof message?.text === 'string') {
            output.push(message.text);
        }

        return output.join('\n\n').trim();
    }

    function inlineMarkdown(text) {
        let value = escapeHTML(text);
        const codeParts = [];

        value = value.replace(/`([^`]+)`/g, (_, code) => {
            const marker = `@@CODE${codeParts.length}@@`;
            codeParts.push(`<code>${code}</code>`);
            return marker;
        });

        value = value.replace(
            /\[([^\]]+)\]\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g,
            '<a href="$2">$1</a>'
        );

        value = value.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        value = value.replace(/__(.+?)__/g, '<strong>$1</strong>');
        value = value.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
        value = value.replace(/~~(.+?)~~/g, '<del>$1</del>');

        codeParts.forEach((html, index) => {
            value = value.replace(`@@CODE${index}@@`, html);
        });

        return value;
    }

    function markdownToHTML(markdown) {
        if (!markdown) return '<p>[Empty message]</p>';

        const lines = String(markdown).replace(/\r/g, '').split('\n');
        const output = [];

        let paragraph = [];
        let listType = null;
        let codeLines = [];
        let inCode = false;
        let codeLanguage = '';

        function flushParagraph() {
            if (!paragraph.length) return;
            output.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
            paragraph = [];
        }

        function closeList() {
            if (!listType) return;
            output.push(`</${listType}>`);
            listType = null;
        }

        function flushCode() {
            if (!inCode) return;

            output.push(
                `<pre><code${codeLanguage ? ` class="language-${escapeHTML(codeLanguage)}"` : ''}>` +
                `${escapeHTML(codeLines.join('\n'))}</code></pre>`
            );

            codeLines = [];
            codeLanguage = '';
            inCode = false;
        }

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];

            if (inCode) {
                if (/^\s*```/.test(line)) {
                    flushCode();
                } else {
                    codeLines.push(line);
                }
                continue;
            }

            const fence = line.match(/^\s*```([\w+-]*)/);

            if (fence) {
                flushParagraph();
                closeList();
                inCode = true;
                codeLanguage = fence[1] || '';
                continue;
            }

            if (!line.trim()) {
                flushParagraph();
                closeList();
                continue;
            }

            if (
                line.includes('|') &&
                i + 1 < lines.length &&
                /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])
            ) {
                flushParagraph();
                closeList();

                const parseCells = row =>
                    row.trim().replace(/^\|/, '').replace(/\|$/, '')
                        .split('|').map(cell => cell.trim());

                const headers = parseCells(line);
                i++;

                output.push('<table><thead><tr>');

                headers.forEach(cell => {
                    output.push(`<th>${inlineMarkdown(cell)}</th>`);
                });

                output.push('</tr></thead><tbody>');

                while (i + 1 < lines.length && lines[i + 1].includes('|')) {
                    i++;
                    const cells = parseCells(lines[i]);

                    output.push('<tr>');

                    headers.forEach((_, index) => {
                        output.push(`<td>${inlineMarkdown(cells[index] || '')}</td>`);
                    });

                    output.push('</tr>');
                }

                output.push('</tbody></table>');
                continue;
            }

            const heading = line.match(/^(#{1,6})\s+(.+)$/);

            if (heading) {
                flushParagraph();
                closeList();

                const level = heading[1].length;

                output.push(
                    `<h${level}>${inlineMarkdown(heading[2])}</h${level}>`
                );

                continue;
            }

            if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
                flushParagraph();
                closeList();
                output.push('<hr>');
                continue;
            }

            if (/^\s*>\s?/.test(line)) {
                flushParagraph();
                closeList();

                const quoteLines = [];

                while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
                    quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
                    i++;
                }

                i--;

                output.push(
                    `<blockquote>${markdownToHTML(quoteLines.join('\n'))}</blockquote>`
                );

                continue;
            }

            const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
            const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);

            if (unordered || ordered) {
                flushParagraph();

                const wantedType = unordered ? 'ul' : 'ol';

                if (listType !== wantedType) {
                    closeList();
                    listType = wantedType;
                    output.push(`<${listType}>`);
                }

                output.push(`<li>${inlineMarkdown((unordered || ordered)[1])}</li>`);
                continue;
            }

            closeList();
            paragraph.push(line.trim());
        }

        flushParagraph();
        closeList();
        flushCode();

        return output.join('\n');
    }

    function convertBackendMessage(message) {
        const role = message?.author?.role;

        if (role !== 'user' && role !== 'assistant') return null;

        const text = extractMessageText(message);

        if (!text) return null;

        return {
            role,
            html: markdownToHTML(text),
            id: message.id || null,
            createTime: message.create_time || null
        };
    }

    // ----------------------------------------
    // SINGULAR ENDPOINT: ACTIVE BRANCH
    // ----------------------------------------

    async function retrieveSingular(id, token) {
        const path = `/backend-api/conversation/${id}`;
        const data = await authenticatedFetch(path, token);

        const mapping = data.mapping;

        if (!mapping || !data.current_node) {
            throw new Error('The response did not contain a message tree.');
        }

        const messages = [];
        const visited = new Set();
        let current = data.current_node;

        while (current && !visited.has(current)) {
            visited.add(current);

            const node = mapping[current];
            if (!node) break;

            if (node.message) {
                const converted = convertBackendMessage(node.message);
                if (converted) messages.push(converted);
            }

            current = node.parent;
        }

        messages.reverse();

        if (!messages.length) {
            throw new Error('No user or assistant messages found in the active branch.');
        }

        return {
            messages,
            title: extractConversationTitle(data),
            nodes: Object.keys(mapping).length,
            source: 'active branch'
        };
    }

    // ----------------------------------------
    // PLURAL ENDPOINT: PAGINATED FALLBACK
    // ----------------------------------------

    async function retrievePlural(id, token) {
        const messages = [];
        const seen = new Set();

        let before = null;
        let pages = 0;
        let hasPrevious = true;
        let title = null;

        while (hasPrevious && pages < 100) {
            const params = new URLSearchParams({
                include_has_versions: 'true',
                num_turns: '100'
            });

            if (before) params.set('before', before);

            const path = `/backend-api/conversations/${id}?${params}`;
            const data = await authenticatedFetch(path, token);

            if (!title) {
                title = extractConversationTitle(data);
            }

            if (!Array.isArray(data.messages)) {
                throw new Error('The response did not contain a messages array.');
            }

            pages++;

            data.messages.forEach(message => {
                const idKey = message.id ||
                    `${message.author?.role}:${message.create_time}:${extractMessageText(message).slice(0, 100)}`;

                if (seen.has(idKey)) return;
                seen.add(idKey);

                const converted = convertBackendMessage(message);
                if (converted) messages.push(converted);
            });

            const page = data.page_info || {};
            hasPrevious = page.has_previous_page === true;

            const cursor = page.start_cursor;

            if (hasPrevious && (!cursor || cursor === before)) {
                throw new Error('Pagination stopped: missing or repeated cursor.');
            }

            before = cursor;

            $('pdf-progress-label').textContent =
                `Backend retrieval · ${pages} page(s) · ${messages.length} messages`;

            $('pdf-progress-percent').textContent = '...';

            await sleep(150);
        }

        if (hasPrevious) {
            throw new Error('Reached the 100-page safety limit.');
        }

        messages.sort((a, b) => {
            const ta = Number(a.createTime) || 0;
            const tb = Number(b.createTime) || 0;
            return ta - tb;
        });

        if (!messages.length) {
            throw new Error('No user or assistant messages were retrieved.');
        }

        return {
            messages,
            title,
            pages,
            source: 'paginated endpoint'
        };
    }

    // ----------------------------------------
    // BACKEND RETRIEVAL CONTROLLER
    // ----------------------------------------

    async function retrieveFromBackend() {
        const id = getConversationId();

        if (!id) {
            throw new Error('Could not identify this conversation ID.');
        }

        $('pdf-progress-label').textContent = 'Authenticating...';

        const session = await getSession();
        const token = session.accessToken;

        $('pdf-progress-label').textContent =
            'Retrieving active conversation branch...';

        try {
            const result = await retrieveSingular(id, token);

            return {
                ...result,
                source: 'backend active branch'
            };

        } catch (singularError) {
            console.warn(
                '[ChatGPT PDF] Active-branch endpoint failed:',
                singularError
            );

            $('pdf-progress-label').textContent =
                'Trying paginated backend retrieval...';

            const result = await retrievePlural(id, token);

            return {
                ...result,
                source: 'backend paginated fallback'
            };
        }
    }

    // ----------------------------------------
    // ORIGINAL DOM MESSAGE EXTRACTION
    // ----------------------------------------

    function getTurns() {
        const container = document.querySelector('.thread-scroll-container');
        if (!container) return [];

        const headings = [...container.querySelectorAll('h4.sr-only')];
        const turns = [];
        const seen = new Set();

        headings.forEach(heading => {
            let current = heading.parentElement;
            let wrapper = null;

            while (current && current !== container) {
                const hasUser = current.querySelector(
                    '[class~="group/user-message"]'
                );

                const hasAssistant = current.querySelector(
                    '[class~="min-w-0"][class~="flex-col"]'
                );

                if (hasUser || hasAssistant) {
                    wrapper = current;
                    break;
                }

                current = current.parentElement;
            }

            if (!wrapper || seen.has(wrapper)) return;

            seen.add(wrapper);
            turns.push(wrapper);
        });

        return turns;
    }

    function getMessages() {
        const messages = [];

        getTurns().forEach(turn => {
            const user = turn.querySelector('[class~="group/user-message"]');

            const assistant = turn.querySelector(
                ':scope > div [class~="min-w-0"][class~="flex-col"]'
            );

            if (user) messages.push({ role: 'user', node: user });
            if (assistant) messages.push({ role: 'assistant', node: assistant });
        });

        return messages;
    }

    function findScrollElement() {
        const thread = document.querySelector('.thread-scroll-container');
        if (!thread) return null;

        let current = thread;

        while (current && current !== document.body) {
            const computed = window.getComputedStyle(current);
            const overflow = computed.overflowY;

            if (
                current.scrollHeight > current.clientHeight + 50 &&
                (overflow === 'auto' || overflow === 'scroll')
            ) {
                return current;
            }

            current = current.parentElement;
        }

        if (thread.scrollHeight > thread.clientHeight + 50) return thread;

        return document.scrollingElement || document.documentElement;
    }

    function makeMessageKey(message) {
        const identified = message.node.closest('[data-message-id]');

        if (identified) {
            return message.role + ':id:' +
                identified.getAttribute('data-message-id');
        }

        const source = message.node.innerHTML;
        let hash = 2166136261;

        for (let i = 0; i < source.length; i++) {
            hash ^= source.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }

        return message.role + ':hash:' + (hash >>> 0);
    }

    function captureCurrentMessages(store) {
        let added = 0;

        getMessages().forEach(message => {
            const key = makeMessageKey(message);

            if (store.has(key)) return;

            store.set(key, {
                role: message.role,
                node: message.node.cloneNode(true)
            });

            added++;
        });

        return added;
    }

    // ----------------------------------------
    // ORIGINAL DOM SCANNER FALLBACK
    // ----------------------------------------

    function updateProgress(percent, label) {
        const safe = Math.max(0, Math.min(100, percent));

        $('pdf-progress-fill').style.width = safe + '%';
        $('pdf-progress-percent').textContent = Math.round(safe) + '%';
        $('pdf-progress-label').textContent = label;
    }

    async function waitAtTop(scroller, store) {
        let stableChecks = 0;
        let previousHeight = scroller.scrollHeight;

        for (let i = 0; i < 24; i++) {
            scroller.scrollTop = 0;
            await sleep(500);

            const added = captureCurrentMessages(store);
            const currentHeight = scroller.scrollHeight;

            if (currentHeight === previousHeight && added === 0) {
                stableChecks++;
            } else {
                stableChecks = 0;
            }

            previousHeight = currentHeight;

            updateProgress(
                0,
                `Checking older history · ${store.size} captured`
            );

            if (stableChecks >= 5) break;
        }
    }

    async function scanLoadedRange(scroller, store, passNumber) {
        let addedThisPass = 0;
        let iterations = 0;
        let stableBottomChecks = 0;
        let previousHeight = scroller.scrollHeight;

        while (iterations < 3000) {
            iterations++;
            addedThisPass += captureCurrentMessages(store);

            const maxScroll = Math.max(
                0,
                scroller.scrollHeight - scroller.clientHeight
            );

            const currentPosition = scroller.scrollTop;

            const progress = maxScroll > 0
                ? (currentPosition / maxScroll) * 100
                : 100;

            updateProgress(
                progress,
                `DOM fallback · Pass ${passNumber} · ${store.size} captured`
            );

            const atBottom =
                currentPosition + scroller.clientHeight >=
                scroller.scrollHeight - 20;

            if (atBottom) {
                await sleep(550);

                const newlyAdded = captureCurrentMessages(store);
                addedThisPass += newlyAdded;

                const currentHeight = scroller.scrollHeight;

                if (
                    currentHeight === previousHeight &&
                    newlyAdded === 0
                ) {
                    stableBottomChecks++;
                } else {
                    stableBottomChecks = 0;
                }

                previousHeight = currentHeight;

                if (stableBottomChecks >= 4) break;

                scroller.scrollTop = scroller.scrollHeight;

            } else {
                stableBottomChecks = 0;

                const step = Math.max(
                    250,
                    Math.floor(scroller.clientHeight * 0.55)
                );

                scroller.scrollTop = Math.min(
                    currentPosition + step,
                    maxScroll
                );

                await sleep(450);
            }

            if (iterations % 10 === 0) await sleep(200);
        }

        if (iterations >= 3000) {
            throw new Error('DOM scanner reached its safety limit.');
        }

        return addedThisPass;
    }

    async function retrieveUsingDOM() {
        const thread = document.querySelector('.thread-scroll-container');

        if (!thread) {
            throw new Error('Could not find the conversation for DOM scanning.');
        }

        const scroller = findScrollElement();

        if (!scroller) {
            throw new Error('Could not find the conversation scroll area.');
        }

        const originalPosition = scroller.scrollTop;
        const store = new Map();
        const maxPasses = 20;
        let completed = false;

        try {
            scroller.scrollTop = 0;
            await sleep(700);

            for (let pass = 1; pass <= maxPasses; pass++) {
                await waitAtTop(scroller, store);

                const added = await scanLoadedRange(scroller, store, pass);

                scannedMessages = Array.from(store.values());
                updateInfo();

                if (added === 0) {
                    completed = true;
                    break;
                }

                scroller.scrollTop = 0;
                await sleep(700);
            }

            scannedMessages = Array.from(store.values());

            if (!scannedMessages.length) {
                throw new Error('The DOM scanner did not capture any messages.');
            }

            return {
                messages: scannedMessages,
                source: completed
                    ? 'DOM fallback scan'
                    : 'DOM fallback scan (completion unconfirmed)',
                complete: completed
            };

        } finally {
            scroller.scrollTop = originalPosition;
            await sleep(300);
        }
    }

    // ----------------------------------------
    // MAIN RETRIEVAL BUTTON
    // ----------------------------------------

    async function scanConversation() {
        if (isScanning) return;

        isScanning = true;
        scannedMessages = null;
        conversationTitle = null;
        selectedMessageIndexes.clear();

        setPreviewOpen(false);

        scanButton.disabled = true;
        previewButton.disabled = true;
        exportButton.disabled = true;

        scanButton.textContent = 'Retrieving conversation...';

        $('pdf-progress').classList.add('visible');
        $('chatpdf-ready-text').textContent = 'Retrieving';

        $('chatpdf-note').textContent =
            'Retrieve the full conversation before exporting.';

        status.textContent =
            'Retrieving conversation directly from ChatGPT...';

        updateProgress(5, 'Starting backend retrieval...');

        try {
            let result;

            try {
                result = await retrieveFromBackend();

                scannedMessages = result.messages;
                conversationTitle = result.title || null;

                initializeMessageSelection();

                $('chatpdf-ready-text').textContent = 'Retrieved';

                $('chatpdf-note').textContent =
                    `Successfully retrieved using ${result.source}.`;

                updateProgress(
                    100,
                    `${result.messages.length} messages retrieved`
                );

                status.textContent =
                    `Success! ${result.messages.length} messages retrieved directly from ChatGPT.`;

                console.log(
                    '[ChatGPT PDF] Backend retrieval successful:',
                    result
                );

            } catch (backendError) {
                console.warn(
                    '[ChatGPT PDF] Backend retrieval failed. Trying DOM fallback:',
                    backendError
                );

                $('chatpdf-note').textContent =
                    'Backend retrieval failed. Switching to the original DOM scanner.';

                status.textContent =
                    `Backend retrieval failed (${backendError.message}). Trying DOM fallback...`;

                updateProgress(0, 'Starting DOM fallback...');

                result = await retrieveUsingDOM();

                scannedMessages = result.messages;
                conversationTitle = null;

                initializeMessageSelection();

                $('chatpdf-ready-text').textContent =
                    result.complete ? 'Scan complete' : 'Check required';

                $('chatpdf-note').textContent = result.source;

                status.textContent =
                    `${result.messages.length} messages captured using DOM fallback.`;

                updateProgress(
                    100,
                    `${result.messages.length} messages captured`
                );
            }

            updateInfo();
            previewButton.disabled = false;

        } catch (error) {
            console.error('[ChatGPT PDF] Retrieval error:', error);

            $('chatpdf-ready-text').textContent = 'Retrieval failed';

            $('chatpdf-note').textContent =
                'Retrieval failed. Check the status and try again.';

            status.textContent = `Error: ${error.message}`;

        } finally {
            isScanning = false;

            scanButton.disabled = false;
            exportButton.disabled = false;

            scanButton.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round">
                    <circle cx="11" cy="11" r="7"/>
                    <path d="m20 20-4-4"/>
                    <path d="M11 8v6M8 11h6"/>
                </svg>
                Retrieve again
            `;

            previewButton.disabled = !scannedMessages;

            updateInfo();
        }
    }

    scanButton.addEventListener('click', scanConversation);

    // ----------------------------------------
    // INFORMATION PANEL
    // ----------------------------------------

    function updateInfo() {
        const messages = getActiveMessages();
        const selected = getSelectedMessages();

        $('chatpdf-count').textContent = messages.length;
        $('chatpdf-selected').textContent = selected.length;

        const title = getTitle();

        $('chatpdf-title').textContent = title;
        $('chatpdf-title').title = title;

        previewButton.disabled = !scannedMessages;

        if (previewOpen) {
            $('preview-count').textContent =
                `${selected.length} of ${messages.length} selected`;
        }
    }

    // ----------------------------------------
    // CLEAN MESSAGE CONTENT
    // ----------------------------------------

    function cleanMessage(node) {
        if (typeof node.html === 'string') {
            return node.html;
        }

        const clone = node.node.cloneNode(true);

        clone.querySelectorAll(
            'button, textarea, input, select, ' +
            '[contenteditable="true"], [role="toolbar"]'
        ).forEach(el => el.remove());

        clone.querySelectorAll(
            '[data-testid*="action"], .turn-action-controls'
        ).forEach(el => el.remove());

        clone.querySelectorAll('[aria-hidden="true"]').forEach(el => el.remove());

        clone.querySelectorAll(
            'svg.lucide-copy, svg.lucide-thumbs-up, svg.lucide-thumbs-down'
        ).forEach(el => el.remove());

        return clone.innerHTML;
    }

    // ----------------------------------------
    // PREVIEW RENDERING
    // ----------------------------------------

    function renderPreview() {
        const container = $('preview-content');
        const messages = getActiveMessages();
        const selectedCount = getSelectedMessages().length;

        container.innerHTML = '';

        $('preview-subtitle').textContent =
            `${getTitle()} · ${messages.length} messages`;

        $('preview-count').textContent =
            `${selectedCount} of ${messages.length} selected`;

        if (!messages.length) {
            container.innerHTML = `
                <div class="preview-empty">
                    No messages found in this conversation.
                </div>
            `;
            return;
        }

        messages.forEach((message, index) => {
            const role = message.role;
            const isUser = role === 'user';

            const card = document.createElement('section');
            card.className =
                `preview-message ${role}${isUser ? ' expanded' : ''}`;

            card.dataset.index = index;

            // Message selection checkbox.
            const checkboxLabel = document.createElement('label');
            checkboxLabel.className = 'preview-select';
            checkboxLabel.title = 'Include this message in the PDF';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'preview-checkbox';
            checkbox.checked = selectedMessageIndexes.has(index);
            checkbox.setAttribute(
                'aria-label',
                `Include ${isUser ? 'user message' : 'ChatGPT response'} ${index + 1}`
            );

            checkbox.addEventListener('change', () => {
                setMessageSelection(index, checkbox.checked);
            });

            checkboxLabel.appendChild(checkbox);

            // Header remains independently clickable for expand/collapse.
            const header = document.createElement('button');
            header.className = 'preview-message-header';
            header.type = 'button';

            const roleArea = document.createElement('span');
            roleArea.className = 'preview-role';

            const roleName = document.createElement('span');
            roleName.textContent = isUser ? 'You' : 'ChatGPT';

            const number = document.createElement('span');
            number.className = 'preview-number';
            number.textContent = `Message ${index + 1}`;

            roleArea.append(roleName, number);

            const state = document.createElement('span');
            state.className = 'preview-state';

            header.append(roleArea, state);

            const body = document.createElement('div');
            body.className = 'preview-message-body';
            body.innerHTML = cleanMessage(message);

            function updateCardState() {
                const expanded = card.classList.contains('expanded');

                state.innerHTML = expanded
                    ? `Expanded <span class="preview-arrow">▾</span>`
                    : `Collapsed <span class="preview-arrow">▾</span>`;
            }

            header.addEventListener('click', () => {
                card.classList.toggle('expanded');
                updateCardState();
            });

            updateCardState();

            const top = document.createElement('div');
            top.className = 'preview-message-top';
            top.append(checkboxLabel, header);

            card.append(top, body);
            container.appendChild(card);
        });

        updateSelectionCount();
    }

    // ----------------------------------------
    // EXPAND / COLLAPSE ALL
    // ----------------------------------------

    function setAllResponsesExpanded(expanded) {
        const cards = $('preview-content').querySelectorAll(
            '.preview-message.assistant'
        );

        cards.forEach(card => {
            card.classList.toggle('expanded', expanded);

            const state = card.querySelector('.preview-state');

            if (state) {
                state.innerHTML = expanded
                    ? `Expanded <span class="preview-arrow">▾</span>`
                    : `Collapsed <span class="preview-arrow">▾</span>`;
            }
        });
    }

    $('preview-expand-all').addEventListener('click', () => {
        setAllResponsesExpanded(true);
    });

    $('preview-collapse-all').addEventListener('click', () => {
        setAllResponsesExpanded(false);
    });

    // ----------------------------------------
    // DOCUMENT GENERATION
    // ----------------------------------------

    function getIndexPreview(message) {
        const temp = document.createElement('div');
        temp.innerHTML = cleanMessage(message);

        return (temp.textContent || temp.innerText || '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 110);
    }

    function buildDocument() {
        const selected = getSelectedMessages();

        if (!selected.length) {
            throw new Error('No messages selected. Select at least one message in the preview.');
        }

        const title = getTitle();
        const date = new Date().toLocaleString();

        // Give every exported message a unique destination ID.
        const messagesWithIds = selected.map((message, index) => ({
            message,
            id: `chatpdf-message-${index + 1}`,
            number: index + 1
        }));

        // The index contains only selected user messages.
        const userMessages = messagesWithIds.filter(
            item => item.message.role === 'user'
        );

        // The question text itself is the clickable link.
        const indexHTML = settings.index && userMessages.length
            ? `
                <nav class="conversation-index">
                    <h2>Conversation index</h2>
                    <ol>
                        ${userMessages.map(item => `
                            <li>
                                <a href="#${item.id}">${escapeHTML(getIndexPreview(item.message))}</a>
                            </li>
                        `).join('')}
                    </ol>
                </nav>
            `
            : '';

        const content = messagesWithIds.map(item => {
            const message = item.message;
            const role = message.role;
            const label = role === 'user' ? 'You' : 'ChatGPT';

            return `
                <section class="message ${role}" id="${item.id}">
                    <div class="message-label">${label}</div>
                    <div class="message-content">
                        ${cleanMessage(message)}
                    </div>
                </section>
            `;
        }).join('');

        return `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<title>${escapeHTML(title)}</title>

<style>
    @page { size:A4 portrait; margin:18mm 16mm; }

    * { box-sizing:border-box; }

    body {
        font-family:Arial,Helvetica,sans-serif;
        color:#222;
        font-size:11pt;
        line-height:1.65;
        margin:0 auto;
        overflow-wrap:anywhere;
    }

    h1 {
        font-size:23pt;
        line-height:1.3;
        margin:0 0 8px;
    }

    h2,h3,h4 {
        line-height:1.35;
        break-after:avoid;
    }

    .document-date {
        color:#777;
        font-size:9pt;
        margin-bottom:25px;
    }

    /* CLICKABLE INDEX */

    .conversation-index {
        margin:24px 0 30px;
        padding:0 0 22px;
        border-bottom:1px solid #ccc;
        break-after:page;
        page-break-after:always;
    }

    .conversation-index h2 {
        font-size:17pt;
        margin:0 0 16px;
    }

    .conversation-index ol {
        padding-left:25px;
    }

    .conversation-index li {
        margin:9px 0;
        padding-left:3px;
        break-inside:avoid;
    }

    .conversation-index a {
        color:#2563eb;
        font-weight:bold;
        text-decoration:underline;
    }

    /* MESSAGES */

    .message {
        margin:22px 0;
        padding:14px 16px;
        border:1px solid #ddd;
        border-radius:7px;
        break-inside:auto;
    }

    .message-label {
        font-weight:bold;
        font-size:9pt;
        color:#555;
        margin-bottom:8px;
        text-transform:uppercase;
        letter-spacing:.5px;
    }

    .user { background:#f5f7fa; }
    .assistant { background:white; }
    .message-content { min-width:0; }

    p { margin:8px 0; }
    ul,ol { padding-left:25px; }
    li { margin:4px 0; }

    table {
        width:100%;
        border-collapse:collapse;
        margin:12px 0;
        font-size:9pt;
    }

    th,td {
        border:1px solid #ccc;
        padding:7px;
        text-align:left;
        vertical-align:top;
    }

    th { background:#eee; }

    pre {
        background:#f1f1f1;
        padding:12px;
        border-radius:5px;
        white-space:pre-wrap;
        overflow-wrap:anywhere;
        font-size:9pt;
        page-break-inside:avoid;
    }

    code {
        font-family:Consolas,monospace;
        overflow-wrap:anywhere;
    }

    img {
        max-width:100%;
        height:auto;
        object-fit:contain;
    }

    blockquote {
        border-left:3px solid #aaa;
        margin-left:0;
        padding-left:14px;
        color:#555;
    }

    a {
        color:#2563eb;
        overflow-wrap:anywhere;
    }

    hr {
        border:none;
        border-top:1px solid #ddd;
        margin:16px 0;
    }

    @media print {
        body {
            -webkit-print-color-adjust:exact;
            print-color-adjust:exact;
        }

        .message { box-shadow:none; }

        .conversation-index {
            break-after:page;
            page-break-after:always;
        }
    }
</style>
</head>

<body>

${settings.title ? `<h1>${escapeHTML(title)}</h1>` : ''}

${settings.date ? `
<div class="document-date">
    Exported on ${escapeHTML(date)}
</div>
` : ''}

${indexHTML}

${content}

</body>
</html>
        `;
    }

    // ----------------------------------------
    // EXPORT
    // ----------------------------------------

    exportButton.addEventListener('click', () => {
        try {
            exportButton.disabled = true;
            exportButton.textContent = 'Preparing document...';

            const html = buildDocument();
            const printWindow = window.open('', '_blank');

            if (!printWindow) {
                throw new Error('Popup blocked. Allow popups for ChatGPT.');
            }

            printWindow.document.open();
            printWindow.document.write(html);
            printWindow.document.close();

            printWindow.addEventListener('load', () => {
                printWindow.focus();

                setTimeout(() => {
                    printWindow.print();
                }, 1000);
            }, { once: true });

            status.textContent =
                'Document prepared. Choose Save as PDF in the print dialog.';

        } catch (error) {
            status.textContent = 'Error: ' + error.message;

        } finally {
            exportButton.disabled = false;

            exportButton.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none"
                     stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 3v12"/>
                    <path d="m7 10 5 5 5-5"/>
                    <path d="M5 21h14"/>
                </svg>
                Export as PDF
            `;

            updateInfo();
        }
    });

    // ----------------------------------------
    // INITIALIZATION
    // ----------------------------------------

    panel.classList.remove('open');
    previewPanel.classList.remove('open');

    bubble.style.display = 'flex';

    previewButton.disabled = true;

    updateInfo();

    console.log('[ChatGPT PDF] Version 1.7.1 initialized.');

})();
