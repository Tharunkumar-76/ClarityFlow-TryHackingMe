# ClarityFlow Frontend

Open `index.html` in a modern browser.

## Clean-start behavior
- No fabricated example projects, dashboard counts, profile identity, or prefilled client request.
- Empty workspace until a real user request is analysed.
- Imported document text is kept separately from the request editor. The editor does not fill with extracted document text.
- Upload progress and file names are shown in the upload area.
- Supported extraction: PDF, DOCX, XLS/XLSX, PPTX, TXT, Markdown, CSV, JSON, RTF, HTML/XML/YAML/log, PNG/JPG/WEBP/TIFF OCR.
- 20 MB per file, 50 MB combined. Some readers are loaded from CDNs and require internet.
- Browser-local analysis history only.

## Limitations
This is not yet a production AI service. The current analysis engine uses local rules. File extraction occurs in the browser. Real LLM analysis, secure cloud storage, authentication, multi-user collaboration and public sharing require backend integration.
