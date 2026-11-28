(() => {
  const player = new Audio();
  const bar = document.createElement('div');
  bar.className = 'player';
  bar.hidden = true;
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  bar.append(status);
  document.body.append(bar);
  const speech = window.speechSynthesis;
  speech?.getVoices();
  let activeUtterance;
  let queue = [];
  let version = 0;

  function button(label, action, parent) {
    const control = document.createElement('button');
    control.className = 'listen';
    control.type = 'button';
    control.textContent = label;
    control.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      action();
    });
    parent.append(control);
    return control;
  }

  function stop() {
    version++;
    activeUtterance = null;
    speech?.cancel();
    player.onended = null;
    player.pause();
    queue = [];
    bar.hidden = true;
  }

  function next() {
    const clip = queue.shift();
    if (!clip) return stop();
    const current = version;
    const language = clip.dataset.language;
    const label = language === 'ar' ? 'Arabic' : 'English';
    bar.hidden = false;
    const voices = speech?.getVoices() || [];
    const segments = [];
    for (const child of clip.childNodes) {
      if (child.nodeType === 1 && child.hasAttribute('data-audio')) continue;
      const text = child.textContent.trim();
      if (!text) continue;
      const lang = child.lang || language;
      const matches = voices.filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === lang);
      const voice = matches.find(v => v.default) || matches.find(v => v.localService) || matches[0];
      segments.push({text, voice});
    }
    if (segments.length && segments.every(part => part.voice) && window.SpeechSynthesisUtterance) {
      status.textContent = 'Reading ' + label + ' · device voice ';
      function speakPart() {
        if (current !== version) return;
        const part = segments.shift();
        if (!part) return next();
        const utterance = new SpeechSynthesisUtterance(part.text);
        activeUtterance = utterance;
        utterance.voice = part.voice;
        utterance.lang = part.voice.lang;
        utterance.rate = 0.9;
        utterance.onend = () => {
          if (activeUtterance === utterance) speakPart();
        };
        utterance.onerror = () => {
          if (current === version && activeUtterance === utterance) recorded();
        };
        speech.speak(utterance);
      }
      speakPart();
    } else {
      recorded();
    }
    function recorded() {
      activeUtterance = null;
      status.textContent = 'Reading ' + label + ' · recorded voice ';
      player.src = clip.dataset.audio + (location.protocol === 'file:' ? '' : '?voice=neural-v1');
      player.onended = () => { if (current === version) next(); };
    player.play().catch(() => {
      if (current === version) {
        queue = [];
        status.textContent = 'Audio could not play. Tap Listen to try again. ';
      }
    });
    }
  }

  function play(nodes) {
    stop();
    queue = [...nodes];
    next();
  }

  button('Stop', stop, bar);
  for (const section of document.querySelectorAll('section')) {
    const toolbar = document.createElement('div');
    toolbar.className = 'listenbar';
    section.querySelector('h2').after(toolbar);
    for (const lang of ['en', 'ar']) {
      const clips = section.querySelectorAll('.row > [data-language="' + lang + '"]');
      if (clips.length) button(lang === 'en' ? '▶ Read English' : '▶ Read Arabic', () => play(clips), toolbar);
    }
  }
  for (const node of document.querySelectorAll('.word b[data-audio]')) {
    button('▶ Listen', () => play([node]), node.parentElement)
      .setAttribute('aria-label', 'Listen to ' + node.textContent);
  }
  for (const details of document.querySelectorAll('details')) {
    const controls = document.createElement('div');
    details.append(controls);
    for (const node of details.querySelectorAll('[data-audio]')) {
      const kind = node.closest('summary') ? 'question' : 'answer';
      const lang = node.dataset.language === 'ar' ? 'Arabic' : 'English';
      button('▶ ' + lang + ' ' + kind, () => play([node]), controls);
    }
  }
})();
