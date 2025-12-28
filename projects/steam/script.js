const editor = document.getElementById('editor');
const preview = document.getElementById('preview');
const buttons = document.querySelectorAll('.buttons button');

function updatePreview() {
  let content = editor.value;
  content = content.replace(/\n/g, '<br>');
  content = content.replace(/\[h1\](.*?)\[\/h1\]/gi, '<h1>$1</h1>');
  content = content.replace(/\[h2\](.*?)\[\/h2\]/gi, '<h2>$1</h2>');
  content = content.replace(/\[h3\](.*?)\[\/h3\]/gi, '<h3>$1</h3>');
  content = content.replace(/\[b\](.*?)\[\/b\]/gi, '<b>$1</b>');
  content = content.replace(/\[u\](.*?)\[\/u\]/gi, '<u>$1</u>');
  content = content.replace(/\[i\](.*?)\[\/i\]/gi, '<i>$1</i>');
  content = content.replace(/\[strike\](.*?)\[\/strike\]/gi, '<strike>$1</strike>');
  content = content.replace(/\[spoiler\](.*?)\[\/spoiler\]/gi, '<span style="background-color: black; color: black;" onclick="this.style.color=\'white\'">$1</span>');
  content = content.replace(/\[noparse\](.*?)\[\/noparse\]/gi, '<pre>$1</pre>');
  content = content.replace(/\[hr\]/gi, '<hr>');
  content = content.replace(/\[code\](.*?)\[\/code\]/gi, '<code>$1</code>');
  content = content.replace(/\[quote=(.*?)\](.*?)\[\/quote\]/gi, '<div class="quote-box"><p class="quote-author">Originally posted by <i>$1</i>:</p><p>$2</p></div>');
  content = content.replace(/\[url=(.*?)\](.*?)\[\/url\]/gi, '<a href="$1" target="_blank">$2</a>');
  content = content.replace(/\[img\](https?:\/\/.*?\.(?:png|jpg|jpeg|gif|svg))\[\/img\]/g, '<img src="$1" alt="Image">');
  content = content.replace(/\[list\]([\s\S]*?)\[\/list\]/gi, function(m, g) {
    let listItems = g;
    listItems = listItems.replace(/\[\*\](.*?)<br>/gi, '<li>$1</li>');
    listItems = listItems.replace(/\[\*\](.*?)$/gi, '<li>$1</li>');
    return '<ul>' + listItems + '</ul>';
  });
  content = content.replace(/\[olist\]([\s\S]*?)\[\/olist\]/gi, function(m, g) {
    let listItems = g;
    listItems = listItems.replace(/\[\*\](.*?)<br>/gi, '<li>$1</li>');
    listItems = listItems.replace(/\[\*\](.*?)$/gi, '<li>$1</li>');
    return '<ol>' + listItems + '</ol>';
  });
  preview.innerHTML = content;
}

editor.addEventListener('input', updatePreview);

buttons.forEach((button) => {
  button.addEventListener('click', function () {
    const tag = this.getAttribute('data-tag');
    if (tag === 'quote') {
      const selectedText = editor.value.substring(editor.selectionStart, editor.selectionEnd);
      document.getElementById('quoteText').value = selectedText;
      document.getElementById('quoteModal').style.display = 'flex';
      return;
    }
    if (tag === 'url') {
      const selectedText = editor.value.substring(editor.selectionStart, editor.selectionEnd);
      document.getElementById('urlText').value = selectedText;
      document.getElementById('urlModal').style.display = 'flex';
      return;
    }
    if (tag === 'img') {
      document.getElementById('imgUrl').value = '';
      document.getElementById('imgModal').style.display = 'flex';
      return;
    }
    let startTag = `[${tag}]`;
    let endTag = tag !== 'hr' ? `[/${tag}]` : '';
    const selectionStart = editor.selectionStart;
    const selectionEnd = editor.selectionEnd;
    editor.setRangeText(
      startTag + editor.value.substring(selectionStart, selectionEnd) + endTag,
      selectionStart,
      selectionEnd,
      'select'
    );
    updatePreview();
  });
});

document.getElementById('insertQuote').addEventListener('click', function () {
  const author = document.getElementById('author').value.trim();
  const quote = document.getElementById('quoteText').value.trim();
  if (author === '' || quote === '') {
    alert('Please enter both author and quote.');
    return;
  }
  const insertion = `[quote=${author}]${quote}[/quote]`;
  const beforeSelection = editor.value.substring(0, editor.selectionStart);
  const afterSelection = editor.value.substring(editor.selectionEnd, editor.value.length);
  editor.value = beforeSelection + insertion + afterSelection;
  document.getElementById('quoteModal').style.display = 'none';
  updatePreview();
});

document.getElementById('insertUrl').addEventListener('click', function () {
  const url = document.getElementById('urlInput').value.trim();
  const linkText = document.getElementById('urlText').value.trim();
  if (url === '' || linkText === '') {
    alert('Please enter both URL and link text.');
    return;
  }
  const insertion = `[url=${url}]${linkText}[/url]`;
  const beforeSelection = editor.value.substring(0, editor.selectionStart);
  const afterSelection = editor.value.substring(editor.selectionEnd, editor.value.length);
  editor.value = beforeSelection + insertion + afterSelection;
  document.getElementById('urlModal').style.display = 'none';
  updatePreview();
});

document.getElementById('insertImg').addEventListener('click', function () {
  const imgUrl = document.getElementById('imgUrl').value.trim();
  if (imgUrl === '') {
    alert('Please enter an image URL.');
    return;
  }
  const urlPattern = /^https?:\/\/.*\.(?:png|jpg|jpeg|gif|svg)$/i;
  if (!urlPattern.test(imgUrl)) {
    alert('Please enter a valid image URL (png, jpg, jpeg, gif, svg).');
    return;
  }
  const insertion = `[img]${imgUrl}[/img]`;
  const beforeSelection = editor.value.substring(0, editor.selectionStart);
  const afterSelection = editor.value.substring(editor.selectionEnd, editor.value.length);
  editor.value = beforeSelection + insertion + afterSelection;
  document.getElementById('imgModal').style.display = 'none';
  updatePreview();
});

editor.addEventListener('keydown', function (e) {
  if (e.ctrlKey) {
    let tag = '';
    switch (e.key.toLowerCase()) {
      case 'b':
        tag = 'b';
        break;
      case 'i':
        tag = 'i';
        break;
      case 'u':
        tag = 'u';
        break;
      case 'k':
        const selectedText = editor.value.substring(editor.selectionStart, editor.selectionEnd);
        document.getElementById('urlText').value = selectedText;
        document.getElementById('urlModal').style.display = 'flex';
        e.preventDefault();
        return;
      case 'shift':
        return;
    }
    if (e.shiftKey) {
      switch (e.key.toLowerCase()) {
        case 'x':
          tag = 'strike';
          break;
        case 'h':
          tag = 'h1';
          break;
      }
    }
    if (tag) {
      const startTag = `[${tag}]`;
      const endTag = tag !== 'hr' ? `[/${tag}]` : '';
      const selectionStart = editor.selectionStart;
      const selectionEnd = editor.selectionEnd;
      editor.setRangeText(
        startTag + editor.value.substring(selectionStart, selectionEnd) + endTag,
        selectionStart,
        selectionEnd,
        'select'
      );
      updatePreview();
      e.preventDefault();
    }
  }
});

function saveTextAsLocalStorage() {
  const text = editor.value;
  localStorage.setItem("markupText", text);
}

function loadTextFromLocalStorage() {
  const savedText = localStorage.getItem("markupText");
  if (savedText) {
    editor.value = savedText;
    updatePreview();
  }
}

editor.addEventListener('input', function () {
  saveTextAsLocalStorage();  
});

document.addEventListener('DOMContentLoaded', (event) => {
  loadTextFromLocalStorage();
});

let isSyncingEditorScroll = false;
let isSyncingPreviewScroll = false;

function syncScroll(source, target, isSourceEditor) {
  const sourceScrollTop = source.scrollTop;
  const sourceScrollHeight = source.scrollHeight - source.clientHeight;
  const targetScrollHeight = target.scrollHeight - target.clientHeight;
  const scrollPercent = sourceScrollHeight > 0 ? sourceScrollTop / sourceScrollHeight : 0;
  const targetScrollTop = targetScrollHeight * scrollPercent;
  target.scrollTop = targetScrollTop;
}

editor.addEventListener('scroll', function () {
  if (!isSyncingEditorScroll) {
    isSyncingPreviewScroll = true;
    syncScroll(editor, preview, true);
  }
  isSyncingEditorScroll = false;
});

preview.addEventListener('scroll', function () {
  if (!isSyncingPreviewScroll) {
    isSyncingEditorScroll = true;
    syncScroll(preview, editor, false);
  }
  isSyncingPreviewScroll = false;
});
