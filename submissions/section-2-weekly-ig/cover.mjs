// A fixed editorial layout keeps news text editable and the art illustrative.
export function cover(hook, source, date) {
  const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;');
  const finance = /\b(kpr|kredit|inden|cicilan|bank|subsidi|bunga)\b/i.test(hook);
  const ink = finance ? '#173547' : '#163C39';
  const paper = finance ? '#F6F0E1' : '#F1F0E3';
  const accent = finance ? '#D26538' : '#387566';
  const light = finance ? '#E2A477' : '#AAC6A0';
  const measure = word => [...word].reduce((n,c) => n + (/[ilI.,'!|]/.test(c) ? 0.34 : /[MmWw@%]/.test(c) ? 1.02 : /[A-Z]/.test(c) ? 0.77 : 0.66),0);
  const wrap = (value, limit) => {
    const lines = [''];
    for (const word of value.split(/\s+/)) {
      for (const char of (lines.at(-1) ? ' ' : '') + word) {
        // Start a new line before a word that will not fit. Split exceptionally long tokens.
        if (char === ' ' && measure(lines.at(-1) + ' ' + word) > limit) { lines.push(''); continue; }
        if (measure(lines.at(-1) + char) > limit) lines.push('');
        lines[lines.length - 1] += char;
      }
    }
    return lines;
  };
  let size = 77;
  let lines = wrap(hook, 930 / size);
  while (lines.length > 4 && size > 42) {
    size -= 4;
    lines = wrap(hook, 930 / size);
  }
  const title = lines.map((line,i) => '<text x="78" y="' + (218+i*88) + '" font-size="' + size + '" font-weight="700">' + esc(line) + '</text>').join('');
  const illustration = finance
    ? '<g stroke="' + ink + '" stroke-width="7" stroke-linejoin="round"><path fill="' + light + '" d="M120 898 353 766 592 903 359 1037Z"/><path fill="' + paper + '" d="M120 898 359 1037V1195L120 1057Z"/><path fill="' + accent + '" d="M359 1037 592 903V1061L359 1195Z"/><path fill="' + paper + '" d="M478 845 693 720 921 850 706 975Z"/><path fill="' + light + '" d="M478 845 706 975V1069L478 938Z"/><path fill="' + accent + '" d="M706 975 921 850V944L706 1069Z"/><g fill="none"><path d="M478 845V709L693 583 921 714V850M693 583V720M706 975V840L478 709M706 840 921 714"/><path d="M176 1023 216 1046V995L176 972ZM251 1067 291 1090V1039L251 1016Z"/></g></g>'
    : '<g stroke="' + ink + '" stroke-width="6" stroke-linejoin="round"><path fill="' + light + '" d="M159 881 387 749 543 838 314 971Z M589 866 779 756 930 842 739 952Z M318 1048 532 925 686 1014 472 1138Z"/><path fill="' + paper + '" d="M207 865V795L293 745 372 790V861L287 911Z M629 853V785L700 744 771 785V854L700 895Z"/><path fill="' + accent + '" d="m196 792 96-85 93 82-95 55Z M616 784l82-76 84 76-81 47Z"/><path fill="none" d="M287 911v-67M700 895v-64"/></g><path d="M171 1007 265 1060 590 871 510 825 704 713" fill="none" stroke="' + accent + '" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><circle cx="171" cy="1007" r="15" fill="' + paper + '" stroke="' + accent + '" stroke-width="8"/><circle cx="704" cy="713" r="17" fill="' + accent + '"/>';
  const alt = 'Sampul bertuliskan “' + hook + '” dengan ' + (finance
    ? 'ilustrasi bangunan berwarna jingga yang sebagian masih berupa rangka.'
    : 'ilustrasi dua rumah dan rute berjalan kaki berwarna hijau.');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350" role="img">'
    + '<title>' + esc(hook) + '</title><desc>' + esc(alt) + '</desc><rect width="1080" height="1350" fill="' + paper + '"/>'
    + '<g font-family="DejaVu Sans, Arial, sans-serif" fill="' + ink + '">'
    + '<text x="78" y="85" font-size="36" font-weight="700">Rumah123</text>'
    + '<text x="1000" y="83" text-anchor="end" font-size="23" letter-spacing="2">PROPERTI MINGGU INI</text>'
    + '<path d="M78 118H1002" stroke="' + ink + '" stroke-width="3"/>'
    + title + illustration
    + '<path d="M78 1234H1002" stroke="' + ink + '" stroke-width="3"/>'
    + '<text x="78" y="1291" font-size="27">' + esc(source) + '</text>'
    + '<text x="1002" y="1291" text-anchor="end" font-size="27">' + esc(date) + '</text></g></svg>';
  return {svg,alt};
}
