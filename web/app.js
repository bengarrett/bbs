(() => {
  const go = new Go();
  let wasmReady = false;
  let currentFileBytes = null;
  let currentFileName = 'bbs';
  let activeBlobUrl = null;
  let lastTextOutput = '';

  const bbsForm = document.getElementById('bbsForm');
  const wasmStatus = document.getElementById('wasmStatus');
  const filePicker = document.getElementById('filePicker');
  const dropzone = document.getElementById('dropzone');
  const selectedFileInfo = document.getElementById('selectedFileInfo');
  const statusMessage = document.getElementById('statusMessage');

  const formatSelect = document.getElementById('format');
  const bbsKindSelect = document.getElementById('bbsKind');
  const utf8Checkbox = document.getElementById('utf8');
  const cssCheckbox = document.getElementById('css');
  const unlockCheckbox = document.getElementById('unlock');

  const previewContainer = document.getElementById('previewContainer');
  const previewPlaceholder = previewContainer.querySelector(
    '.preview-placeholder'
  );
  const previewOutput = document.getElementById('previewOutput');
  const previewImage = document.getElementById('previewImage');
  const resultMeta = document.getElementById('resultMeta');
  const metaDetected = document.getElementById('metaDetected');
  const metaInputSize = document.getElementById('metaInputSize');
  const metaOutputSize = document.getElementById('metaOutputSize');
  const metaTime = document.getElementById('metaTime');
  const downloadBtn = document.getElementById('downloadBtn');
  const copyBtn = document.getElementById('copyBtn');
  const sampleLink = document.getElementById('sampleLink');
  const wildcatSampleLink = document.getElementById('wildcatSampleLink');
  const telegardSampleLink = document.getElementById('telegardSampleLink');

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function syncControls() {
    const isHTML = formatSelect.value === 'html';
    const isPNG = formatSelect.value === 'png';
    cssCheckbox.disabled = !isHTML;
    utf8Checkbox.disabled = isHTML || isPNG;
  }

  function applyDynamicCSS(kind = 'pcboard') {
    if (!wasmReady || typeof globalThis.bbs?.css !== 'function') return;
    let styleEl = document.getElementById('bbsDynamicStyle');
    if (!styleEl && document.head) {
      styleEl = document.createElement('style');
      styleEl.id = 'bbsDynamicStyle';
      document.head.appendChild(styleEl);
    }
    if (styleEl) {
      styleEl.textContent = globalThis.bbs.css(kind);
    }
  }

  async function initWasm() {
    try {
      const response = await fetch('bbs-web.wasm');
      if (!response.ok) {
        throw new Error(
          `Failed to fetch bbs-web.wasm (${response.status} ${response.statusText})`
        );
      }
      const { instance } = await WebAssembly.instantiateStreaming(
        response,
        go.importObject
      );
      go.run(instance);
      wasmReady = true;
      applyDynamicCSS('pcboard');
      wasmStatus.textContent = 'Ready v' + globalThis.bbs.version();
      if (currentFileBytes) {
        triggerConvert();
      } else {
        loadPCBoardSample();
      }
    } catch (err) {
      console.error('WASM load error:', err);
      wasmStatus.textContent = 'WASM Failed';
      showStatus('Could not load WebAssembly module: ' + err.message, 'error');
    }
  }

  function showStatus(msg, type = 'error') {
    statusMessage.textContent = msg;
    statusMessage.className = `status-message ${type}`;
    statusMessage.classList.remove('hidden');
  }

  function clearStatus() {
    statusMessage.classList.add('hidden');
    statusMessage.textContent = '';
  }

  function handleFile(file) {
    clearStatus();
    currentFileName = file.name.replace(/\.[^/.]+$/, '') || 'bbs';
    const reader = new FileReader();
    reader.onload = (e) => {
      currentFileBytes = new Uint8Array(e.target.result);
      selectedFileInfo.textContent = `Selected: ${file.name} (${formatBytes(currentFileBytes.length)})`;
      selectedFileInfo.classList.remove('hidden');
      if (wasmReady) {
        triggerConvert();
      }
    };
    reader.onerror = () => showStatus('Failed to read file', 'error');
    reader.readAsArrayBuffer(file);
  }

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });
  dropzone.addEventListener('dragleave', () =>
    dropzone.classList.remove('dragover')
  );
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  });
  filePicker.addEventListener('change', (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  });

  function loadPCBoardSample() {
    clearStatus();
    // Built-in CP437 PCBoard sample (80x25: rainbow defacto2 banner + box + footer)
    const lines = [
      '@CLS@',
      '@X08      \xFA @X0C     \xB1\xDB\xDB\xDF@X06 \xDF      @X0E \xB1\xDB\xDB\xDF \xDF    @X09          \xDF \xDF\xB1\xDB\xDB    @X05         \xDF \xDF\xDB\xDB\xDB@X08 \xFA@X07',
      '@X08      : @X0C\xB1\xDB\xDB\xDF \xB2\xDB\xDB @X06\xB1\xDB\xDB\xDF\xDF\xDB\xDB\xB2@X0E \xB2\xDB\xDB\xDF\xDF@X0A\xB1\xDB\xDB\xDF\xDF\xDB\xDB\xDB@X0B \xB1\xDB\xDB\xDF\xDF\xDB\xDB\xB2@X09 \xB2\xDB\xDB\xDF@X0D \xB1\xDB\xDB\xDF\xDF\xDB\xDB\xDB@X05 \xB1\xDB\xDB\xDF\xDF\xDF\xDF\xDF@X08 :@X07',
      '@X08 \xFA \xFA\xFA\xC4\xC5\xC4@X0C\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB\xC4@X06\xB2\xDB\xDB\xC4\xDC\xDB\xDB\xDB@X0E\xC4\xDB\xDB\xDB\xC4\xC4@X0A\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB@X0B\xC4\xB2\xDB\xDB\xC4\xC4\xC4\xC4\xC4@X09\xC4\xDB\xDB\xDB\xC4@X0D\xC4\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB@X05\xC4\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB@X08\xC4\xC5\xC4\xFA\xFA \xFA@X07',
      '@X08      \xB3 @X0C\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xB2 @X06\xDB\xDB\xDB\xDC\xDC\xDC\xDC\xDC@X0E\xDC\xDB\xDB\xB2  @X0A\xDB\xDB\xDB\xDC \xDB\xDB\xDB@X0B\xDC\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xDB@X09 \xDB\xDB\xDB\xDC@X0D\xDC\xDB\xDB\xDB\xDC \xDB\xDB\xDB@X05\xDC\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xDB@X08 \xB3@X07',
      '@X08\xFA \xFA\xFA\xC4\xC4\xC5\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xFA\xFA            @X0F    defacto2.net   @X08            \xFA\xFA\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC5\xC4\xC4\xFA\xFA \xFA@X07',
      '@X08      \xB3                                                                 :@X07',
      '',
      ' '.repeat(21) + '@X1F\xC9' + '\xCD'.repeat(35) + '\xBB@X07',
      ' '.repeat(21) +
        '@X1F\xBA  @X1EWELCOME TO THE BBS TEST SYSTEM!  @X1F\xBA@X07',
      ' '.repeat(21) +
        '@X1F\xBA  @X1BPCBoard @X color codes -> UTF-8  @X1F\xBA@X07',
      ' '.repeat(21) + '@X1F\xC8' + '\xCD'.repeat(35) + '\xBC@X07',
      ' '.repeat(24) + '@X0AOnline 24/7 @X07| @X0CSysop: Ben @X07| @X0E28.8k',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      ' '.repeat(5) +
        '@X08Prompted @PCB placeholder, original Defacto2 logo handdrawn by Antibody.',
      ' '.repeat(2) +
        '@X08Use the Configure to play around with this. Or better, use some real BBS art!@X07',
    ];
    loadSampleLines(lines, 'sample.pcb');
  }

  function loadWildcatSample() {
    clearStatus();
    // Built-in CP437 WildCat! sample (80x25: rainbow defacto2 banner + box + footer)
    const lines = [
      '@CLS@',
      '@08@      \xFA @0C@     \xB1\xDB\xDB\xDF@06@ \xDF      @0E@ \xB1\xDB\xDB\xDF \xDF    @09@          \xDF \xDF\xB1\xDB\xDB    @05@         \xDF \xDF\xDB\xDB\xDB@08@ \xFA@07@',
      '@08@      : @0C@\xB1\xDB\xDB\xDF \xB2\xDB\xDB @06@\xB1\xDB\xDB\xDF\xDF\xDB\xDB\xB2@0E@ \xB2\xDB\xDB\xDF\xDF@0A@\xB1\xDB\xDB\xDF\xDF\xDB\xDB\xDB@0B@ \xB1\xDB\xDB\xDF\xDF\xDB\xDB\xB2@09@ \xB2\xDB\xDB\xDF@0D@ \xB1\xDB\xDB\xDF\xDF\xDB\xDB\xDB@05@ \xB1\xDB\xDB\xDF\xDF\xDF\xDF\xDF@08@ :@07@',
      '@08@ \xFA \xFA\xFA\xC4\xC5\xC4@0C@\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB\xC4@06@\xB2\xDB\xDB\xC4\xDC\xDB\xDB\xDB@0E@\xC4\xDB\xDB\xDB\xC4\xC4@0A@\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB@0B@\xC4\xB2\xDB\xDB\xC4\xC4\xC4\xC4\xC4@09@\xC4\xDB\xDB\xDB\xC4@0D@\xC4\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB@05@\xC4\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB@08@\xC4\xC5\xC4\xFA\xFA \xFA@07@',
      '@08@      \xB3 @0C@\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xB2 @06@\xDB\xDB\xDB\xDC\xDC\xDC\xDC\xDC@0E@\xDC\xDB\xDB\xB2  @0A@\xDB\xDB\xDB\xDC \xDB\xDB\xDB@0B@\xDC\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xDB@09@ \xDB\xDB\xDB\xDC@0D@\xDC\xDB\xDB\xDB\xDC \xDB\xDB\xDB@05@\xDC\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xDB@08@ \xB3@07@',
      '@08@\xFA \xFA\xFA\xC4\xC4\xC5\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xFA\xFA            @0F@    defacto2.net   @08@            \xFA\xFA\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC5\xC4\xC4\xFA\xFA \xFA@07@',
      '@08@      \xB3                                                                 :@07@',
      '',
      ' '.repeat(21) + '@1F@\xC9' + '\xCD'.repeat(35) + '\xBB@07@',
      ' '.repeat(21) +
        '@1F@\xBA  @1E@WELCOME TO THE BBS TEST SYSTEM!  @1F@\xBA@07@',
      ' '.repeat(21) +
        '@1F@\xBA   @1B@WildCat! @xx@ colors -> UTF-8   @1F@\xBA@07@',
      ' '.repeat(21) + '@1F@\xC8' + '\xCD'.repeat(35) + '\xBC@07@',
      ' '.repeat(24) + '@0A@Online 24/7 @07@| @0C@Sysop: Ben @07@| @0E@28.8k',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      ' '.repeat(2) +
        '@08@Prompted WildCat! placeholder, original Defacto2 logo handdrawn by Antibody.',
      ' '.repeat(2) +
        '@08@Use the Configure to play around with this. Or better, use some real BBS art!@07@',
    ];
    loadSampleLines(lines, 'sample.bbs');
  }

  function loadTelegardSample() {
    clearStatus();
    // Built-in CP437 Telegard sample (80x25: rainbow defacto2 banner + box + footer)
    const lines = [
      '',
      '`08      \xFA `0C     \xB1\xDB\xDB\xDF`06 \xDF      `0E \xB1\xDB\xDB\xDF \xDF    `09          \xDF \xDF\xB1\xDB\xDB    `05         \xDF \xDF\xDB\xDB\xDB`08 \xFA`07',
      '`08      : `0C\xB1\xDB\xDB\xDF \xB2\xDB\xDB `06\xB1\xDB\xDB\xDF\xDF\xDB\xDB\xB2`0E \xB2\xDB\xDB\xDF\xDF`0A\xB1\xDB\xDB\xDF\xDF\xDB\xDB\xDB`0B \xB1\xDB\xDB\xDF\xDF\xDB\xDB\xB2`09 \xB2\xDB\xDB\xDF`0D \xB1\xDB\xDB\xDF\xDF\xDB\xDB\xDB`05 \xB1\xDB\xDB\xDF\xDF\xDF\xDF\xDF`08 :`07',
      '`08 \xFA \xFA\xFA\xC4\xC5\xC4`0C\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB\xC4`06\xB2\xDB\xDB\xC4\xDC\xDB\xDB\xDB`0E\xC4\xDB\xDB\xDB\xC4\xC4`0A\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB`0B\xC4\xB2\xDB\xDB\xC4\xC4\xC4\xC4\xC4`09\xC4\xDB\xDB\xDB\xC4`0D\xC4\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB`05\xC4\xB2\xDB\xDB\xC4\xC4\xDB\xDB\xDB`08\xC4\xC5\xC4\xFA\xFA \xFA`07',
      '`08      \xB3 `0C\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xB2 `06\xDB\xDB\xDB\xDC\xDC\xDC\xDC\xDC`0E\xDC\xDB\xDB\xB2  `0A\xDB\xDB\xDB\xDC \xDB\xDB\xDB`0B\xDC\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xDB`09 \xDB\xDB\xDB\xDC`0D\xDC\xDB\xDB\xDB\xDC \xDB\xDB\xDB`05\xDC\xDB\xDB\xDB\xDC\xDC\xDB\xDB\xDB`08 \xB3`07',
      '`08\xFA \xFA\xFA\xC4\xC4\xC5\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xFA\xFA            `0F    defacto2.net   `08            \xFA\xFA\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC4\xC5\xC4\xC4\xFA\xFA \xFA`07',
      '`08      \xB3                                                                 :`07',
      '',
      ' '.repeat(21) + '`1F\xC9' + '\xCD'.repeat(35) + '\xBB`07',
      ' '.repeat(21) +
        '`1F\xBA  `1EWELCOME TO THE BBS TEST SYSTEM!  `1F\xBA`07',
      ' '.repeat(21) +
        '`1F\xBA   `1BTelegard `xx colors -> UTF-8    `1F\xBA`07',
      ' '.repeat(21) + '`1F\xC8' + '\xCD'.repeat(35) + '\xBC`07',
      ' '.repeat(24) + '`0AOnline 24/7 `07| `0CSysop: Ben `07| `0E28.8k',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      ' '.repeat(2) +
        '`08Prompted Telegard placeholder, original Defacto2 logo handdrawn by Antibody.',
      ' '.repeat(2) +
        '`08Use the Configure to play around with this. Or better, use some real BBS art!`07',
    ];
    loadSampleLines(lines, 'sample.tg');
  }

  function loadSampleLines(lines, fileName) {
    const text = lines.join('\r\n');
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) {
      bytes[i] = text.charCodeAt(i) & 0xff;
    }
    currentFileName = fileName.replace(/\.[^/.]+$/, '') || 'sample';
    currentFileBytes = bytes;
    selectedFileInfo.textContent = `Selected: ${fileName} (${formatBytes(bytes.length)})`;
    selectedFileInfo.classList.remove('hidden');
    if (wasmReady) triggerConvert();
  }

  if (sampleLink) {
    sampleLink.addEventListener('click', (e) => {
      e.preventDefault();
      loadPCBoardSample();
    });
  }
  if (wildcatSampleLink) {
    wildcatSampleLink.addEventListener('click', (e) => {
      e.preventDefault();
      loadWildcatSample();
    });
  }
  if (telegardSampleLink) {
    telegardSampleLink.addEventListener('click', (e) => {
      e.preventDefault();
      loadTelegardSample();
    });
  }

  async function triggerConvert() {
    if (!wasmReady || !currentFileBytes) return;

    clearStatus();
    const format = formatSelect.value;
    const opts = {
      bbs: bbsKindSelect.value,
      utf8: utf8Checkbox.checked,
      css: cssCheckbox.checked,
      unlock: unlockCheckbox.checked,
    };

    const startTime = performance.now();

    try {
      const info = globalThis.bbs.detect(currentFileBytes);
      metaDetected.textContent = info.valid ? info.format : 'None detected';

      let outBytes;
      let ext = 'txt';
      let mime = 'text/plain;charset=utf-8';

      if (format === 'html') {
        const activeKind =
          opts.bbs === 'auto' ? info.name || 'pcboard' : opts.bbs;
        applyDynamicCSS(activeKind);
        const html = await globalThis.bbs.toHTML(currentFileBytes, opts);
        lastTextOutput = html;
        previewImage.classList.add('hidden');
        previewImage.removeAttribute('src');
        previewOutput.innerHTML = await globalThis.bbs.toHTML(
          currentFileBytes,
          {
            bbs: opts.bbs,
            css: false,
            unlock: opts.unlock,
          }
        );
        previewOutput.classList.remove('hidden');
        copyBtn.classList.remove('hidden');
        outBytes = new TextEncoder().encode(html);
        ext = 'html';
        mime = 'text/html;charset=utf-8';
      } else if (format === 'png') {
        outBytes = await globalThis.bbs.toPNG(currentFileBytes, opts);
        lastTextOutput = '';
        previewOutput.classList.add('hidden');
        previewOutput.textContent = '';
        copyBtn.classList.add('hidden');
        ext = 'png';
        mime = 'image/png';
      } else {
        const isANSI = format === 'ansi';
        const convert = isANSI ? globalThis.bbs.toANSI : globalThis.bbs.strip;
        const rawOut = await convert(currentFileBytes, opts);
        const previewText = opts.utf8
          ? rawOut
          : await convert(currentFileBytes, {
              bbs: opts.bbs,
              utf8: true,
              unlock: opts.unlock,
            });
        lastTextOutput = previewText;
        previewImage.classList.add('hidden');
        previewImage.removeAttribute('src');
        previewOutput.textContent = previewText;
        previewOutput.classList.remove('hidden');
        copyBtn.classList.remove('hidden');
        outBytes =
          typeof rawOut === 'string'
            ? new TextEncoder().encode(rawOut)
            : rawOut;
        ext = isANSI ? 'ans' : 'txt';
        if (isANSI) {
          mime = 'application/octet-stream';
        }
      }

      const elapsed = ((performance.now() - startTime) / 1000).toFixed(3);

      if (activeBlobUrl) {
        URL.revokeObjectURL(activeBlobUrl);
      }
      activeBlobUrl = URL.createObjectURL(new Blob([outBytes], { type: mime }));

      if (format === 'png') {
        previewImage.src = activeBlobUrl;
        previewImage.classList.remove('hidden');
      }

      previewContainer.classList.remove('empty');
      previewPlaceholder.classList.add('hidden');

      metaInputSize.textContent = formatBytes(currentFileBytes.length);
      metaOutputSize.textContent = formatBytes(outBytes.length);
      metaTime.textContent = `${elapsed}s`;

      downloadBtn.href = activeBlobUrl;
      downloadBtn.download = `${currentFileName}.${ext}`;
      downloadBtn.textContent = `Download .${ext}`;
      resultMeta.classList.remove('hidden');
    } catch (err) {
      showStatus('Conversion error: ' + err.message, 'error');
    }
  }

  copyBtn.addEventListener('click', async () => {
    if (!lastTextOutput) return;
    try {
      await navigator.clipboard.writeText(lastTextOutput);
      const prev = copyBtn.textContent;
      copyBtn.textContent = 'Copied!';
      setTimeout(() => {
        copyBtn.textContent = prev;
      }, 1500);
    } catch (err) {
      showStatus('Copy failed: ' + err.message, 'error');
    }
  });

  bbsForm.addEventListener('submit', (e) => e.preventDefault());

  bbsForm.addEventListener('change', () => {
    syncControls();
    if (currentFileBytes && wasmReady) {
      triggerConvert();
    }
  });

  bbsForm.addEventListener('reset', () => {
    clearStatus();
    currentFileBytes = null;
    currentFileName = 'bbs';
    lastTextOutput = '';

    selectedFileInfo.classList.add('hidden');
    selectedFileInfo.textContent = '';

    if (activeBlobUrl) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = null;
    }

    previewContainer.classList.add('empty');
    previewOutput.innerHTML = '';
    previewOutput.classList.add('hidden');
    previewImage.removeAttribute('src');
    previewImage.classList.add('hidden');
    copyBtn.classList.remove('hidden');
    previewPlaceholder.classList.remove('hidden');
    resultMeta.classList.add('hidden');
    downloadBtn.removeAttribute('href');
    setTimeout(syncControls, 0);
  });

  syncControls();
  initWasm();
})();
