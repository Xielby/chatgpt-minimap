'use strict';
// Each entry pairs Simplified Chinese with English. Only extension-authored
// text uses this catalog. Conversation text and third-party controls stay intact.
const TRI18n = (() => {
  const browserLanguage = (navigator.language || chrome.i18n.getUILanguage() || 'en');
  const initial = /^zh(?:-|_|$)/i.test(browserLanguage) ? 'zh' : 'en';
  let language = initial;
  const quantity = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
  const messages = {
    toolbar: ['显示或隐藏问答目录', 'Show or hide the question list'],
    questions: ['问答目录', 'Questions'],
    expand: ['展开问题列表', 'Show questions'],
    collapse: ['收起为短线', 'Collapse list'],
    switchLanguage: ['Switch to English', '切换为中文'],
    languageButton: ['EN', '中文'],
    unsavedLanguage: ['语言已切换，但未能保存偏好。', 'Language changed, but the preference could not be saved.'],
    one: ['单条阅读', 'Focus'],
    pair: ['双栏对照', 'Compare'],
    exitOne: ['关闭单条阅读，返回原对话', 'Exit Focus and return to chat'],
    exitPair: ['关闭双栏对照，返回原对话', 'Exit Compare and return to chat'],
    needTwo: ['双栏对照需要至少两轮问答', 'Compare requires at least two turns'],
    loadTwo: ['双栏对照需要两轮问答，请先在原对话中加载更多内容。', 'Load at least two turns in the original chat to compare answers.'],
    search: ['搜索本对话的问题', 'Search questions'],
    empty: ['未找到匹配的问题', 'No matching questions'],
    nav: ['按问题选择问答', 'Choose a question'],
    count: [n => '已收录 ' + n + ' 条', n => quantity(n, 'turn')],
    countHint: ['已收录的问题数量，可能未包括全部历史', 'Questions indexed so far. Earlier questions may be missing.'],
    left: ['左', 'L'],
    right: ['右', 'R'],
    top: ['上', 'Top'],
    bottom: ['下', 'Bottom'],
    locate: ['定位', 'Find'],
    titleOnly: ['仅标题', 'Title only'],
    titlesOnly: [n => n + ' 条仅标题', n => quantity(n, 'title') + ' only'],
    cachedHint: ['（可从缓存阅读）', ' (cached answer available)'],
    titleHint: ['（仅有标题，尝试定位原文）', ' (title only, click to find in chat)'],
    turn: [n => '第 ' + n + ' 轮', n => 'Turn ' + n],
    pinned: ['已固定', 'Pinned'],
    comparing: ['对照', 'Compare'],
    swap: ['交换左右两栏', 'Swap left and right answers'],
    swapVertical: ['交换上下两条', 'Swap top and bottom answers'],
    home: ['在原对话中查看这轮问答', 'View this turn in chat'],
    archived: ['存档', 'Imported'],
    cached: ['缓存', 'Cached'],
    opening: ['正在打开本机记录…', 'Opening saved answer…'],
    missing: ['正文未保留，请用「补齐目录」重新定位。', 'Answer unavailable. Try Load more to find it in the chat.'],
    waiting: ['正在等待这轮回答显示。', 'Waiting for this answer to appear.'],
    missingTitle: ['仅有标题，可用「补齐目录」查找原文。', 'Only the title is available. Try Load more to find the answer.'],
    viewOriginal: ['查看原文', 'View in chat'],
    returnToLoad: ['返回原对话加载历史', 'Return to chat to load history'],
    copyText: ['复制正文', 'Copy text'],
    copyMarkdown: ['复制缓存正文为 Markdown', 'Copy cached answer as Markdown'],
    copiedMarkdown: ['已复制正文 Markdown', 'Answer copied as Markdown'],
    copyTextFailed: ['未能写入剪贴板，请手动选择正文。', 'Copy failed. Select the text and copy it manually.'],
    copyCode: ['复制代码', 'Copy code'],
    copiedCode: ['已复制代码', 'Code copied'],
    copyCodeFailed: ['浏览器未允许写入剪贴板，请选中代码后复制。', 'Clipboard access denied. Select the code and copy it manually.'],
    imagePrompt: ['图片提问', 'Image question'],
    attachmentPrompt: ['附件或语音提问', 'Attachment or voice question'],
    imageOriginal: ['图片在原文中', 'View image in chat'],
    widget: [name => (name || '交互内容') + ' · 回原文查看', name => (name || 'Interactive content') + ' · View in chat'],
    imageNote: [alt => '〔' + (alt || '图片') + '，见原文〕', alt => '[' + (alt || 'Image') + ' · View in chat]'],
    graphicNote: ['〔图形或交互内容见原文〕', '[View graphic or interactive content in chat]'],

    settings: ['目录设置', 'Settings'],
    remember: ['在本机记住此对话', 'Save this chat locally'],
    remembered: ['已在本机记住此对话', 'Saved on this device'],
    forget: ['关闭本机记忆并清除缓存', 'Stop saving this chat and clear its cache'],
    chapters: ['按章节分组', 'Group by chapter'],
    erase: ['清除本对话缓存', 'Clear chat cache'],
    cancel: ['取消', 'Cancel'],
    confirm: ['确认清除', 'Clear cache'],
    confirmDetail: ['仅移除此扩展保存的目录、正文和阅读位置，原对话保持不变。', 'Clear the outline, saved answers and reading positions for this chat? The original chat will stay intact.'],
    blocked: ['当前页面仅支持临时阅读。', 'Only temporary reading is available on this page.'],
    savedDetail: ['已将目录与可用的文字正文保存在本机。再次点按可关闭并清除。', 'The outline and available answers are saved locally. Click again to stop saving and clear them.'],
    stopped: ['已清除。当前页面不再写入，刷新后恢复临时记忆。', 'Cache cleared. Refresh the page to resume temporary storage.'],
    temporaryDetail: ['默认暂存于当前标签页。开启后，目录、文字正文和阅读位置会保留在本机，直到手动清除。', 'By default, history lasts for this tab. Enable local storage to keep the outline, text and reading positions until you clear them.'],
    local: ['已在本机记住', 'Saved locally'],
    page: ['仅本页', 'This page'],
    session: ['本次暂存', 'This tab'],
    cleared: ['已清除本对话缓存，原对话保持不变。', 'Cache cleared. The original chat is unchanged.'],
    storageFull: ['本机存储空间不足或暂不可用，本页仍可阅读。', 'Local storage is full or unavailable. You can still read this page.'],
    otherTab: ['另一标签页已更改存储设置，请刷新同步。', 'Storage settings changed in another tab. Refresh to update them.'],
    trimmed: ['临时空间不足，刷新后仅保留目录。', 'Temporary storage is full. Only the outline will survive a refresh.'],
    enabled: ['已开启本机记忆，仅保存这条对话。', 'Local storage enabled for this chat only.'],
    eraseFailed: ['删除本机记录失败，可重新尝试。', 'Could not clear the local copy. Try again.'],

    more: ['补齐目录', 'Load more'],
    earlier: ['查看更早一段', 'Show earlier turns'],
    importer: ['导入本对话的 JSON', 'Import chat JSON'],
    supplement: [
      n => (n ? '从网页目录新增 ' + n + ' 条标题。' : '网页目录没有更多可识别的标题。') + '可向前查看一段，或选择本机导出文件，只导入当前对话。',
      n => (n ? 'Added ' + quantity(n, 'title') + ' from the page.' : 'No more titles found on this page.') + ' Show earlier turns or import just this chat from your local export.'
    ],
    atTop: ['已到当前网页顶部。若仍有缺口，可导入对话 JSON。', 'You are at the top of the page. Import a JSON export to fill remaining gaps.'],
    loading: ['正在等待网页显示更早的问答…', 'Waiting for earlier turns to load…'],
    added: [n => '已新增 ' + n + ' 条。可继续向前，或直接点选问题。', n => 'Added ' + quantity(n, 'question') + '. Go back further or select a question.'],
    noneAdded: ['这一段未发现新提问。可继续向前，或导入导出的 JSON 文件。', 'No new questions found here. Go back further or import a JSON export.'],
    onlyTitle: ['这条提问只有标题。可向前查看，或导入存档补充正文。', 'Only the title is available. Show earlier turns or import an export to read the answer.'],
    locateFailed: ['未能定位这条原文，试试「补齐目录」。', 'Could not find this turn. Try Load more.'],
    importing: ['正在本机查找当前对话…', 'Looking for this chat in your local export…'],
    noBranch: ['这条存档没有可识别的当前分支。', 'No active branch was found in this export.'],
    incomplete: ['这条对话的存档结构不完整。', 'The export for this chat is incomplete.'],
    noQuestions: ['存档中没有可识别的提问。', 'No questions could be found in this export.'],
    needChat: ['请在已保存的对话中导入。', 'Open a saved chat before importing.'],
    tooLarge: ['文件大于 100 MB，请选择较小的分卷 JSON。', 'File exceeds 100 MB. Choose a smaller JSON part.'],
    unzip: ['请先解压导出文件，再选择 conversations JSON。', 'Extract the export first, then choose the conversations JSON file.'],
    unreadable: ['无法读取该 JSON，请检查导出文件。', 'Could not read this JSON file. Check your export.'],
    noMatch: ['所选文件里没有当前对话。可以多选其他 JSON 分卷。', 'This chat was not found. Select additional JSON parts from your export.'],
    noOverlap: ['存档和当前页面没有相同的提问 ID，无法安全合并分支。', 'No question IDs match this chat. The branches cannot be merged safely.'],
    newArchive: ['当前分支与存档有差异，请用更新的存档。', 'The active branch differs from the export. Try a newer export.'],
    imported: [
      (n, count, saved) => '新增 ' + n + ' 条提问，导入 ' + count + ' 条正文。' + (saved ? '' : '可在目录设置中开启本机记忆。'),
      (n, count, saved) => 'Added ' + quantity(n, 'question') + ' and imported ' + quantity(count, 'answer') + '.' + (saved ? '' : ' Enable local storage in Settings to keep them.')
    ],
    importFailed: ['导入失败，请检查文件。', 'Import failed. Check your file.']
  };
  function t(key, ...args) {
    const entry = messages[key][language === 'zh' ? 0 : 1];
    return typeof entry === 'function' ? entry(...args) : entry;
  }
  function set(value) {
    const next = value === 'zh' || value === 'en' ? value : initial;
    if (next === language) return false;
    language = next;
    return true;
  }
  // Generated labels survive cloneNode. Never translate user-provided text by matching it.
  function label(node, key, arg) {
    node.dataset.trLabel = key;
    if (arg) node.dataset.trArg = arg;
    node.textContent = t(key, arg);
    return node;
  }
  function refresh(root) {
    for (const node of root.querySelectorAll('[data-tr-label]')) {
      node.textContent = t(node.dataset.trLabel, node.dataset.trArg);
    }
  }
  return { t, set, label, refresh, get language() { return language; } };
})();
