(() => {
  'use strict';

  const SECTION_STORAGE_KEYS = Object.freeze([
    'tas:year9-product-development:v1:section:m01s01',
    'tas:year9-product-development:v1:section:m01s02',
    'tas:year9-product-development:v1:section:m01s03',
    'tas:year9-product-development:v1:section:m02s01',
    'tas:year9-product-development:v1:section:m02s02',
    'tas:year9-product-development:v1:section:m02s03',
    'tas:year9-product-development:v1:section:m03s01',
    'tas:year9-product-development:v1:section:m03s02',
    'tas:year9-product-development:v1:section:m03s03',
    'tas:year9-product-development:v1:section:m04s01',
    'tas:year9-product-development:v1:section:m04s02',
    'tas:year9-product-development:v1:section:m04s03',
    'tas:year9-product-development:v1:section:m05s01',
    'tas:year9-product-development:v1:section:m05s02',
    'tas:year9-product-development:v1:section:m05s03',
    'tas:year9-product-development:v1:section:m06s01',
    'tas:year9-product-development:v1:section:m06s02',
    'tas:year9-product-development:v1:section:m06s03'
  ]);

  const ACTIVITY_STORAGE_KEYS = Object.freeze([
    'tas:year9-product-development:v1:activity:m01s01',
    'tas:year9-product-development:v1:activity:m01s02',
    'tas:year9-product-development:v1:activity:m01s03',
    'tas:year9-product-development:v1:activity:m02s01',
    'tas:year9-product-development:v1:activity:m02s02',
    'tas:year9-product-development:v1:activity:m02s03',
    'tas:year9-product-development:v1:activity:m03s01',
    'tas:year9-product-development:v1:activity:m03s02',
    'tas:year9-product-development:v1:activity:m03s03',
    'tas:year9-product-development:v1:activity:m04s01',
    'tas:year9-product-development:v1:activity:m04s02',
    'tas:year9-product-development:v1:activity:m04s03',
    'tas:year9-product-development:v1:activity:m05s01',
    'tas:year9-product-development:v1:activity:m05s02',
    'tas:year9-product-development:v1:activity:m05s03',
    'tas:year9-product-development:v1:activity:m06s01',
    'tas:year9-product-development:v1:activity:m06s02',
    'tas:year9-product-development:v1:activity:m06s03'
  ]);

  const FOLIO_TEXT_KEY = 'tas:year9-product-development:folio:v1:text';
  const FOLIO_IMAGE_KEY = 'tas:year9-product-development:folio:v1:images';
  const ASSESSMENT_KEY = 'tas:year9-product-development:assessment:v1';
  const PUZZLE_KEY = 'tas:year9-product-development:puzzles:v1';
  const FOLIO_SCHEMA = 'year9-food-product-development-folio-v1';
  const FOLIO_IDS = ['brief', 'criteria', 'research', 'ideas', 'specification', 'prototype', 'brand', 'evaluation'];
  const LONG_RESPONSE_MIN_CHARS = 80;
  const FOLIO_IMAGE_FILE_MAX_BYTES = 1572864;
  const FOLIO_IMAGE_RECORD_MAX_CHARS = 3 * 1024 * 1024;

  const parseRecord = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_error) {
      return fallback;
    }
  };

  const writeRecord = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_error) {
      return false;
    }
  };

  const removeRecord = key => {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (_error) {
      return false;
    }
  };

  const snapshotRecord = key => {
    try {
      return { ok: true, value: localStorage.getItem(key) };
    } catch (_error) {
      return { ok: false, value: null };
    }
  };

  const restoreRecordSnapshot = (key, snapshot) => {
    if (!snapshot?.ok) return false;
    try {
      if (snapshot.value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, snapshot.value);
      return true;
    } catch (_error) {
      return false;
    }
  };

  const downloadBlob = (filename, blob) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const escapeHtml = value => String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');

  const armReset = (button, action) => {
    if (button.dataset.resetArmed !== 'true') {
      button.dataset.resetArmed = 'true';
      button.dataset.originalLabel = button.textContent;
      button.textContent = 'Click again to confirm reset';
      setTimeout(() => {
        if (button.dataset.resetArmed === 'true') {
          button.dataset.resetArmed = 'false';
          button.textContent = button.dataset.originalLabel || 'Reset';
        }
      }, 5000);
      return;
    }
    button.dataset.resetArmed = 'false';
    button.textContent = button.dataset.originalLabel || 'Reset';
    action();
  };

  const sectionIsComplete = state => {
    const answers = state && typeof state.answers === 'object' ? state.answers : {};
    return Object.keys(answers).length >= 10 && String(state?.longResponse || '').trim().length >= LONG_RESPONSE_MIN_CHARS;
  };

  const sectionSavedCount = state => {
    const answers = state && typeof state.answers === 'object' ? state.answers : {};
    return Math.min(10, Object.keys(answers).length) + (String(state?.longResponse || '').trim().length >= LONG_RESPONSE_MIN_CHARS ? 1 : 0);
  };

  const showQuestionFeedback = question => {
    const selected = question.querySelector('input[type="radio"]:checked');
    const output = question.querySelector('[data-question-feedback]');
    if (!output) return;
    output.replaceChildren();
    if (!selected) {
      output.className = 'feedback';
      return;
    }
    const feedback = selected.dataset.feedback || 'Review the section explanation and try again.';
    const isCorrect = selected.dataset.correct === 'true';
    output.className = isCorrect ? 'feedback good' : 'feedback try';
    const status = isCorrect ? 'Correct — ' : 'Not yet — ';
    const message = feedback
      .replace(/\s*Revisit\b[\s\S]*$/i, '')
      .replace(/^(?:Correct|Not yet|Incorrect)\b[\s.!?—–:;-]*/i, '');
    output.append(document.createTextNode(status + message));
    const help = question.dataset.helpAnchor;
    if (help) {
      output.append(document.createTextNode(' '));
      const link = document.createElement('a');
      link.href = help;
      link.textContent = 'Review the section help.';
      output.append(link);
    }
  };

  const stateFromPackage = packageNode => {
    const answers = {};
    const completion = {};
    packageNode.querySelectorAll('[data-question-id]').forEach(question => {
      const selected = question.querySelector('input[type="radio"]:checked');
      if (selected) {
        answers[question.dataset.questionId] = selected.value;
        completion[question.dataset.questionId] = true;
      }
    });
    return {
      answers,
      completion,
      longResponse: packageNode.querySelector('[data-long-response]')?.value || '',
      updatedAt: new Date().toISOString()
    };
  };

  const renderPackageStatus = (packageNode, state, persistenceOk = true) => {
    const count = sectionSavedCount(state);
    const status = packageNode.querySelector('[data-save-status]');
    const complete = sectionIsComplete(state);
    if (!persistenceOk) {
      packageNode.dataset.complete = 'false';
      if (status) status.textContent = 'Latest change could not be saved in this browser. Your earlier saved work is unchanged; copy your response before leaving this page.';
      return;
    }
    packageNode.dataset.complete = String(complete);
    if (status) {
      status.textContent = complete
        ? 'Complete on this device · 11 of 11 saved'
        : `${count ? 'Saved on this device' : 'Not started'} · ${count} of 11 saved`;
    }
  };

  const restorePackage = packageNode => {
    const key = packageNode.dataset.storageKey;
    const state = parseRecord(key, { answers: {}, completion: {}, longResponse: '' });
    packageNode.querySelectorAll('[data-question-id]').forEach(question => {
      const value = state.answers?.[question.dataset.questionId];
      question.querySelectorAll('input[type="radio"]').forEach(input => {
        input.checked = input.value === value;
      });
      showQuestionFeedback(question);
    });
    const response = packageNode.querySelector('[data-long-response]');
    if (response) response.value = state.longResponse || '';
    renderPackageStatus(packageNode, state);
    return state;
  };

  const exportPackage = packageNode => {
    const state = stateFromPackage(packageNode);
    const title = packageNode.querySelector('summary span')?.textContent || packageNode.dataset.sectionId;
    const answers = [...packageNode.querySelectorAll('[data-question-id]')].map((question, index) => {
      const selected = question.querySelector('input[type="radio"]:checked');
      return `${index + 1}. ${question.querySelector('legend')?.textContent || ''}\nCurrent choice: ${selected?.parentElement?.innerText?.trim() || 'Not answered'}`;
    });
    const text = [
      'FORMATIVE LEARNING EVIDENCE',
      title,
      `Exported: ${new Date().toLocaleString('en-AU')}`,
      '',
      ...answers,
      '',
      'LONG RESPONSE',
      state.longResponse || 'Not completed',
      '',
      'This browser-local record is not formal assessment or proof of submission.'
    ].join('\n');
    downloadBlob(`${packageNode.dataset.sectionId}-formative-evidence.txt`, new Blob([text], { type: 'text/plain;charset=utf-8' }));
  };

  const updateModuleProgress = () => {
    const main = document.querySelector('main[data-module-id]');
    if (!main) return;
    const packages = [...main.querySelectorAll('[data-learning-package]')];
    const states = packages.map(item => parseRecord(item.dataset.storageKey, {}));
    const completeCount = states.filter(sectionIsComplete).length;
    document.querySelectorAll('[data-module-progress-text]').forEach(node => {
      node.textContent = `${completeCount} of ${packages.length} learning packages complete`;
    });
    document.querySelectorAll('[data-module-progress-bar]').forEach(node => {
      node.style.width = `${packages.length ? (completeCount / packages.length) * 100 : 0}%`;
      node.parentElement?.setAttribute('aria-valuenow', String(completeCount));
    });
    packages.forEach((packageNode, index) => {
      const sid = packageNode.dataset.sectionId;
      const state = states[index];
      const review = document.querySelector(`[data-review-link="${sid}"] [data-review-status]`);
      if (review) review.textContent = sectionIsComplete(state) ? 'Complete on this device' : `${sectionSavedCount(state)} of 11 saved`;
    });
    const resume = document.querySelector('[data-module-resume]');
    if (resume) {
      const next = packages.find((item, index) => !sectionIsComplete(states[index]));
      if (next) {
        resume.href = `#${next.id}`;
        resume.textContent = 'Continue with the next package';
      } else {
        const number = Number(main.dataset.moduleId.slice(1));
        resume.href = number < 6 ? `module-${String(number + 1).padStart(2, '0')}.html` : '../folio.html';
        resume.textContent = number < 6 ? 'Continue to the next module' : 'Continue to My folio';
      }
    }
  };

  const initialisePackages = () => {
    document.querySelectorAll('[data-learning-package]').forEach(packageNode => {
      restorePackage(packageNode);
      const save = () => {
        const state = stateFromPackage(packageNode);
        if (!writeRecord(packageNode.dataset.storageKey, state)) {
          renderPackageStatus(packageNode, state, false);
          return;
        }
        renderPackageStatus(packageNode, state);
        updateModuleProgress();
        updateCourseProgress();
      };
      packageNode.querySelectorAll('input[type="radio"]').forEach(input => {
        input.addEventListener('change', () => {
          showQuestionFeedback(input.closest('[data-question-id]'));
          save();
        });
      });
      packageNode.querySelector('[data-long-response]')?.addEventListener('input', save);
      packageNode.querySelector('[data-export-package]')?.addEventListener('click', () => exportPackage(packageNode));
      packageNode.querySelector('[data-print-package]')?.addEventListener('click', () => {
        const wasOpen = packageNode.open;
        packageNode.open = true;
        document.body.classList.add('print-package');
        packageNode.classList.add('print-target');
        window.print();
        setTimeout(() => {
          document.body.classList.remove('print-package');
          packageNode.classList.remove('print-target');
          packageNode.open = wasOpen;
        }, 300);
      });
      packageNode.querySelector('[data-reset-package]')?.addEventListener('click', event => {
        armReset(event.currentTarget, () => {
          if (!removeRecord(packageNode.dataset.storageKey)) {
            renderPackageStatus(packageNode, stateFromPackage(packageNode), false);
            return;
          }
          packageNode.querySelectorAll('input[type="radio"]').forEach(input => { input.checked = false; });
          packageNode.querySelectorAll('[data-question-feedback]').forEach(node => { node.replaceChildren(); node.className = 'feedback'; });
          const response = packageNode.querySelector('[data-long-response]');
          if (response) response.value = '';
          renderPackageStatus(packageNode, {});
          updateModuleProgress();
          updateCourseProgress();
        });
      });
    });
    updateModuleProgress();
  };

  const activityIsComplete = state => Boolean(state?.markedComplete) && String(state?.notes || '').trim().length >= 20;

  const renderActivityStatus = (card, state, persistenceOk = true) => {
    const status = card.querySelector('[data-activity-status]');
    const useful = String(state?.notes || '').trim().length >= 20;
    if (!status) return;
    if (!persistenceOk) {
      status.textContent = 'Latest change could not be saved in this browser. Your earlier saved activity record is unchanged; copy these notes before leaving the page.';
      return;
    }
    if (activityIsComplete(state)) status.textContent = 'Complete on this device · formative practice only';
    else if (state?.markedComplete && !useful) status.textContent = 'Add a useful written record before this activity counts as complete.';
    else if (String(state?.notes || '').trim()) status.textContent = 'Notes saved on this device · mark complete when finished.';
    else status.textContent = 'Not started · formative practice only';
  };

  const updateActivityProgress = () => {
    const cards = [...document.querySelectorAll('[data-activity-card]')];
    if (!cards.length) return;
    const complete = cards.filter(card => activityIsComplete(parseRecord(card.dataset.storageKey, {}))).length;
    const output = document.querySelector('[data-activity-bank-progress]');
    if (output) output.textContent = `${complete} of ${cards.length} activities complete`;
  };

  const initialiseActivities = () => {
    document.querySelectorAll('[data-activity-card]').forEach(card => {
      const state = parseRecord(card.dataset.storageKey, { notes: '', markedComplete: false });
      const notes = card.querySelector('[data-activity-notes]');
      const complete = card.querySelector('[data-activity-complete]');
      if (notes) notes.value = state.notes || '';
      if (complete) complete.checked = Boolean(state.markedComplete);
      renderActivityStatus(card, state);
      const save = () => {
        const next = {
          notes: notes?.value || '',
          markedComplete: Boolean(complete?.checked),
          updatedAt: new Date().toISOString()
        };
        if (!writeRecord(card.dataset.storageKey, next)) {
          renderActivityStatus(card, next, false);
          return;
        }
        renderActivityStatus(card, next);
        updateActivityProgress();
        updateCourseProgress();
      };
      notes?.addEventListener('input', save);
      complete?.addEventListener('change', save);
      card.querySelector('[data-reset-activity]')?.addEventListener('click', event => {
        armReset(event.currentTarget, () => {
          if (!removeRecord(card.dataset.storageKey)) {
            renderActivityStatus(card, {
              notes: notes?.value || '',
              markedComplete: Boolean(complete?.checked)
            }, false);
            return;
          }
          if (notes) notes.value = '';
          if (complete) complete.checked = false;
          renderActivityStatus(card, {});
          updateActivityProgress();
          updateCourseProgress();
        });
      });
      card.querySelector('[data-print-activity]')?.addEventListener('click', () => {
        const wasOpen = card.open;
        card.open = true;
        document.body.classList.add('print-activity');
        card.classList.add('print-target');
        window.print();
        setTimeout(() => {
          document.body.classList.remove('print-activity');
          card.classList.remove('print-target');
          card.open = wasOpen;
        }, 300);
      });
    });
    updateActivityProgress();
  };

  const normaliseAnswer = value => String(value || '').toLowerCase().replace(/[^a-z]/g, '');

  const initialisePuzzles = () => {
    const storedPuzzleState = parseRecord(PUZZLE_KEY, { solved: [] });
    let puzzleState = { solved: Array.isArray(storedPuzzleState?.solved) ? storedPuzzleState.solved : [] };
    document.querySelectorAll('[data-puzzle]').forEach(card => {
      const input = card.querySelector('[data-puzzle-input]');
      const output = card.querySelector('[data-puzzle-feedback]');
      const puzzleId = card.dataset.puzzleId;
      if (puzzleState.solved?.includes(puzzleId) && output) {
        output.textContent = `Solved: ${card.dataset.answer}`;
        output.className = 'feedback good';
      }
      card.querySelector('[data-check-puzzle]')?.addEventListener('click', () => {
        const correct = normaliseAnswer(input?.value) === normaliseAnswer(card.dataset.answer);
        if (correct && !puzzleState.solved.includes(puzzleId)) {
          const next = { solved: [...puzzleState.solved, puzzleId] };
          if (!writeRecord(PUZZLE_KEY, next)) {
            if (output) {
              output.textContent = 'That answer is correct, but this browser could not save the solved result. Keep this page open or record the answer elsewhere before leaving.';
              output.className = 'feedback try';
            }
            return;
          }
          puzzleState = next;
        }
        if (output) {
          output.textContent = correct ? `Correct — ${card.dataset.answer}.` : 'Not yet. Use the clue, rearrange every letter and try again.';
          output.className = correct ? 'feedback good' : 'feedback try';
        }
      });
      card.querySelector('[data-reset-puzzle]')?.addEventListener('click', () => {
        const next = { solved: puzzleState.solved.filter(item => item !== puzzleId) };
        if (next.solved.length !== puzzleState.solved.length && !writeRecord(PUZZLE_KEY, next)) {
          if (output) {
            output.textContent = 'This browser could not clear the saved solved result. Your earlier result is still saved.';
            output.className = 'feedback try';
          }
          input?.focus();
          return;
        }
        puzzleState = next;
        if (input) input.value = '';
        if (output) { output.textContent = ''; output.className = 'feedback'; }
        input?.focus();
      });
    });
  };

  let folioText = {};
  let folioImages = {};
  const folioUnsavedText = new Set();

  const renderFolioImage = card => {
    const id = card.dataset.folioId;
    const preview = card.querySelector('[data-folio-image-preview]');
    if (!preview) return;
    preview.replaceChildren();
    const imageRecord = folioImages[id];
    if (!imageRecord?.dataUrl) {
      const empty = document.createElement('p');
      empty.textContent = 'No image saved.';
      preview.append(empty);
      return;
    }
    const image = document.createElement('img');
    image.src = imageRecord.dataUrl;
    image.alt = folioText[id]?.caption || `Saved evidence image for folio card ${id}`;
    preview.append(image);
  };

  const renderFolioProgress = () => {
    const cards = [...document.querySelectorAll('[data-folio-card]')];
    if (!cards.length) return;
    let complete = 0;
    let nextCard = null;
    cards.forEach(card => {
      const id = card.dataset.folioId;
      const count = String(folioText[id]?.response || '').trim().length;
      const done = count >= 60;
      if (done) complete += 1;
      else if (!nextCard) nextCard = card;
      const status = card.querySelector('[data-folio-status]');
      if (status) {
        if (folioUnsavedText.has(id)) status.textContent = 'Latest text or caption change is not saved. Your earlier saved card remains unchanged; copy this work before leaving the page.';
        else status.textContent = done ? `Evidence card complete on this device · ${count} characters` : count ? `Saved on this device · ${count} characters (60 needed to count)` : 'Not started';
      }
    });
    const progress = document.querySelector('[data-folio-progress]');
    if (progress) progress.textContent = `${complete} of ${cards.length} evidence cards complete`;
    const bar = document.querySelector('[data-folio-progress-bar]');
    if (bar) {
      bar.style.width = `${cards.length ? (complete / cards.length) * 100 : 0}%`;
      bar.parentElement?.setAttribute('aria-valuenow', String(complete));
    }
    const next = document.querySelector('[data-folio-next]');
    if (next) next.textContent = nextCard ? `Next: ${nextCard.querySelector('h2')?.textContent || nextCard.dataset.folioId}` : 'All eight evidence cards have a substantive response. Review, back up and follow your teacher’s submission instructions.';
    updateCourseProgress();
  };

  const saveFolioText = (nextText, id) => {
    const ok = writeRecord(FOLIO_TEXT_KEY, nextText);
    const toolStatus = document.querySelector('[data-folio-tool-status]');
    if (ok) {
      folioText = nextText;
      folioUnsavedText.delete(id);
      if (toolStatus && !folioUnsavedText.size) toolStatus.textContent = 'Latest folio text saved on this device. Saving is not submission.';
    } else {
      folioUnsavedText.add(id);
      if (toolStatus) toolStatus.textContent = 'This browser could not save the latest folio text. Your earlier saved folio is unchanged; copy the unsaved text before leaving this page.';
    }
    renderFolioProgress();
    return ok;
  };

  const folioImageRecordWithinBudget = images => JSON.stringify(images).length <= FOLIO_IMAGE_RECORD_MAX_CHARS;

  const saveFolioImages = (nextImages, successMessage = 'Image saved in this browser and included in backup and evidence export.') => {
    const toolStatus = document.querySelector('[data-folio-tool-status]');
    if (!folioImageRecordWithinBudget(nextImages)) {
      if (toolStatus) toolStatus.textContent = 'That image would take the combined folio image record over its 3 MB encoded-data budget. Choose a smaller image or remove an existing image. Your saved images are unchanged.';
      return false;
    }
    if (!writeRecord(FOLIO_IMAGE_KEY, nextImages)) {
      if (toolStatus) toolStatus.textContent = 'The image could not be saved, usually because browser storage is full. Choose a smaller image or download a backup. Your saved images are unchanged.';
      return false;
    }
    folioImages = nextImages;
    if (toolStatus) toolStatus.textContent = successMessage;
    return true;
  };

  const folioBackup = () => ({
    schema: FOLIO_SCHEMA,
    courseId: 'year-9-food-product-development',
    createdAt: new Date().toISOString(),
    text: folioText,
    images: folioImages,
    boundary: 'Editable browser-local backup; this file is not submission.'
  });

  const exportFolioHtml = () => {
    const sections = FOLIO_IDS.map(id => {
      const card = document.querySelector(`[data-folio-id="${id}"]`);
      const title = card?.querySelector('h2')?.textContent || id;
      const prompt = card?.querySelector('.folio-prompt > p')?.textContent || '';
      const response = folioText[id]?.response || 'Not completed';
      const caption = folioText[id]?.caption || '';
      const image = folioImages[id]?.dataUrl
        ? `<figure><img src="${folioImages[id].dataUrl}" alt="${escapeHtml(caption || `Evidence image for ${title}`)}"><figcaption>${escapeHtml(caption)}</figcaption></figure>`
        : '';
      return `<section><h2>${escapeHtml(title)}</h2><p><strong>Prompt:</strong> ${escapeHtml(prompt)}</p><div class="response">${escapeHtml(response).replaceAll('\n', '<br>')}</div>${image}</section>`;
    }).join('');
    const documentHtml = `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>Snack Founder folio evidence</title><style>body{font:16px/1.55 system-ui;max-width:850px;margin:2rem auto;padding:0 1rem;color:#2f2330}section{border-top:2px solid #6c2f62;padding:1rem 0;break-inside:avoid}img{max-width:100%;max-height:520px}.response{white-space:normal}small{color:#665767}@media print{body{margin:0}}</style></head><body><h1>Snack Founder folio evidence</h1><p>Exported ${escapeHtml(new Date().toLocaleString('en-AU'))}</p><p><small>This export is not proof of submission. Follow the teacher’s official submission instructions.</small></p>${sections}</body></html>`;
    downloadBlob('snack-founder-folio-evidence.html', new Blob([documentHtml], { type: 'text/html;charset=utf-8' }));
  };

  const initialiseFolio = () => {
    if (!document.querySelector('[data-folio-page]')) return;
    folioText = parseRecord(FOLIO_TEXT_KEY, {});
    folioImages = parseRecord(FOLIO_IMAGE_KEY, {});
    document.querySelectorAll('[data-folio-card]').forEach(card => {
      const id = card.dataset.folioId;
      const response = card.querySelector('[data-folio-response]');
      const caption = card.querySelector('[data-folio-caption]');
      if (response) response.value = folioText[id]?.response || '';
      if (caption) caption.value = folioText[id]?.caption || '';
      renderFolioImage(card);
      const saveText = () => {
        const nextText = {
          ...folioText,
          [id]: {
            response: response?.value || '',
            caption: caption?.value || '',
            updatedAt: new Date().toISOString()
          }
        };
        saveFolioText(nextText, id);
        renderFolioImage(card);
      };
      response?.addEventListener('input', saveText);
      caption?.addEventListener('input', saveText);
      card.querySelector('[data-folio-image-input]')?.addEventListener('change', event => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        const toolStatus = document.querySelector('[data-folio-tool-status]');
        if (!file) return;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          if (toolStatus) toolStatus.textContent = 'That file type is not supported. Choose a JPEG, PNG or WebP image.';
          input.value = '';
          return;
        }
        if (file.size > FOLIO_IMAGE_FILE_MAX_BYTES) {
          if (toolStatus) toolStatus.textContent = 'That image is larger than 1.5 MB. Resize it before adding it to the browser-local folio.';
          input.value = '';
          return;
        }
        const reader = new FileReader();
        reader.addEventListener('load', () => {
          const nextImages = {
            ...folioImages,
            [id]: { dataUrl: reader.result, name: file.name, type: file.type, size: file.size }
          };
          saveFolioImages(nextImages);
          renderFolioImage(card);
          input.value = '';
        });
        reader.readAsDataURL(file);
      });
      card.querySelector('[data-remove-folio-image]')?.addEventListener('click', () => {
        if (!folioImages[id]) return;
        const nextImages = { ...folioImages };
        delete nextImages[id];
        saveFolioImages(nextImages, 'Saved evidence image removed from this browser-local folio.');
        renderFolioImage(card);
      });
    });
    document.querySelector('[data-download-folio-backup]')?.addEventListener('click', () => {
      downloadBlob('snack-founder-folio-backup.json', new Blob([JSON.stringify(folioBackup(), null, 2)], { type: 'application/json' }));
      const status = document.querySelector('[data-folio-tool-status]');
      if (status && folioUnsavedText.size) status.textContent = 'Backup downloaded from the last saved folio. Unsaved text still visible on this page was not included.';
    });
    const restoreInput = document.querySelector('[data-restore-folio]');
    const restoreTrigger = document.querySelector('[data-restore-folio-trigger]');
    restoreTrigger?.addEventListener('click', () => restoreInput?.click());
    restoreInput?.addEventListener('change', event => {
      const file = event.currentTarget.files?.[0];
      const status = document.querySelector('[data-folio-tool-status]');
      if (!file) return;
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        const priorText = folioText;
        const priorImages = folioImages;
        let textSnapshot = null;
        let imageSnapshot = null;
        let textWritten = false;
        let imageWritten = false;
        try {
          const backup = JSON.parse(reader.result);
          if (backup.schema !== FOLIO_SCHEMA || backup.courseId !== 'year-9-food-product-development') throw new Error('wrong schema');
          if (!backup.text || typeof backup.text !== 'object' || Array.isArray(backup.text) || !backup.images || typeof backup.images !== 'object' || Array.isArray(backup.images)) throw new Error('invalid records');
          if (!folioImageRecordWithinBudget(backup.images)) throw new Error('image budget');
          for (const record of Object.values(backup.images)) {
            if (record?.dataUrl && !/^data:image\/(jpeg|png|webp);base64,/i.test(record.dataUrl)) throw new Error('unsafe image record');
          }
          textSnapshot = snapshotRecord(FOLIO_TEXT_KEY);
          imageSnapshot = snapshotRecord(FOLIO_IMAGE_KEY);
          if (!textSnapshot.ok || !imageSnapshot.ok) throw new Error('storage unavailable');
          if (!writeRecord(FOLIO_IMAGE_KEY, backup.images)) throw new Error('storage full');
          imageWritten = true;
          if (!writeRecord(FOLIO_TEXT_KEY, backup.text)) throw new Error('storage full');
          textWritten = true;
          folioText = backup.text;
          folioImages = backup.images;
          folioUnsavedText.clear();
          if (status) status.textContent = 'Backup restored. Reloading the folio…';
          location.reload();
        } catch (error) {
          const textRolledBack = !textWritten || restoreRecordSnapshot(FOLIO_TEXT_KEY, textSnapshot);
          const imagesRolledBack = !imageWritten || restoreRecordSnapshot(FOLIO_IMAGE_KEY, imageSnapshot);
          folioText = priorText;
          folioImages = priorImages;
          if (status) {
            if (!textRolledBack || !imagesRolledBack) status.textContent = 'The restore did not complete, and this browser could not confirm the rollback. Download the current saved backup before continuing.';
            else if (error.message === 'image budget') status.textContent = 'That backup exceeds the 3 MB combined image-data budget, so it was not restored. Your saved folio is unchanged.';
            else if (error.message === 'storage full' || error.message === 'storage unavailable') status.textContent = 'This browser could not store the complete backup, so the restore was rolled back. Your saved folio is unchanged.';
            else status.textContent = 'That backup does not match this course and schema, so it was not restored. Your saved folio is unchanged.';
          }
          renderFolioProgress();
          restoreTrigger?.focus();
        }
      });
      reader.readAsText(file);
      event.currentTarget.value = '';
    });
    document.querySelector('[data-export-folio]')?.addEventListener('click', () => {
      exportFolioHtml();
      const status = document.querySelector('[data-folio-tool-status]');
      if (status && folioUnsavedText.size) status.textContent = 'Evidence downloaded from the last saved folio. Unsaved text still visible on this page was not included.';
    });
    document.querySelector('[data-print-folio]')?.addEventListener('click', () => window.print());
    document.querySelector('[data-reset-folio]')?.addEventListener('click', event => {
      armReset(event.currentTarget, () => {
        const status = document.querySelector('[data-folio-tool-status]');
        const textSnapshot = snapshotRecord(FOLIO_TEXT_KEY);
        const imageSnapshot = snapshotRecord(FOLIO_IMAGE_KEY);
        if (!textSnapshot.ok || !imageSnapshot.ok) {
          if (status) status.textContent = 'This browser could not confirm the saved folio before resetting, so nothing was cleared.';
          return;
        }
        const textRemoved = removeRecord(FOLIO_TEXT_KEY);
        const imagesRemoved = textRemoved && removeRecord(FOLIO_IMAGE_KEY);
        if (textRemoved && imagesRemoved) {
          location.reload();
          return;
        }
        const textRolledBack = !textRemoved || restoreRecordSnapshot(FOLIO_TEXT_KEY, textSnapshot);
        const imagesRolledBack = !imagesRemoved || restoreRecordSnapshot(FOLIO_IMAGE_KEY, imageSnapshot);
        if (status) {
          status.textContent = textRolledBack && imagesRolledBack
            ? 'This browser could not clear the complete folio, so the reset was rolled back. Your saved folio is unchanged.'
            : 'The reset did not complete, and this browser could not confirm the rollback. Download the current saved backup before continuing.';
        }
      });
    });
    renderFolioProgress();
  };

  const updateCourseProgress = () => {
    const percentNode = document.querySelector('[data-course-progress-percent]');
    if (!percentNode) return;
    const sectionStates = SECTION_STORAGE_KEYS.map(key => parseRecord(key, {}));
    const activityStates = ACTIVITY_STORAGE_KEYS.map(key => parseRecord(key, {}));
    const textState = parseRecord(FOLIO_TEXT_KEY, {});
    const sectionComplete = sectionStates.filter(sectionIsComplete).length;
    const activityComplete = activityStates.filter(activityIsComplete).length;
    const folioComplete = FOLIO_IDS.filter(id => String(textState[id]?.response || '').trim().length >= 60).length;
    const complete = sectionComplete + activityComplete + folioComplete;
    const total = 44;
    const percent = Math.round((complete / total) * 100);
    percentNode.textContent = `${percent}%`;
    const text = document.querySelector('[data-course-progress-text]');
    if (text) text.textContent = `${complete} of ${total} required learning actions complete`;
    const bar = document.querySelector('[data-course-progress-bar]');
    if (bar) {
      bar.style.width = `${percent}%`;
      bar.parentElement?.setAttribute('aria-valuenow', String(complete));
    }
    const resume = document.querySelector('[data-course-resume]');
    if (!resume) return;
    const nextSectionIndex = sectionStates.findIndex(state => !sectionIsComplete(state));
    if (nextSectionIndex >= 0) {
      const moduleNumber = Math.floor(nextSectionIndex / 3) + 1;
      const sectionNumber = (nextSectionIndex % 3) + 1;
      resume.href = `modules/module-${String(moduleNumber).padStart(2, '0')}.html#m${String(moduleNumber).padStart(2, '0')}s${String(sectionNumber).padStart(2, '0')}-check`;
      resume.textContent = `Continue Module ${moduleNumber}, Section ${sectionNumber}`;
      return;
    }
    const nextActivityIndex = activityStates.findIndex(state => !activityIsComplete(state));
    if (nextActivityIndex >= 0) {
      const moduleNumber = Math.floor(nextActivityIndex / 3) + 1;
      const sectionNumber = (nextActivityIndex % 3) + 1;
      resume.href = `activities.html#m${String(moduleNumber).padStart(2, '0')}s${String(sectionNumber).padStart(2, '0')}-activity`;
      resume.textContent = `Continue Activity ${nextActivityIndex + 1}`;
      return;
    }
    const nextFolio = FOLIO_IDS.find(id => String(textState[id]?.response || '').trim().length < 60);
    if (nextFolio) {
      resume.href = `folio.html#folio-${nextFolio}`;
      resume.textContent = 'Continue My folio';
      return;
    }
    resume.href = 'folio.html';
    resume.textContent = 'Review and export My folio';
  };

  const initialiseAssessmentReadReceipt = () => {
    const checkbox = document.querySelector('[data-assessment-read]');
    if (!checkbox) return;
    const status = document.querySelector('[data-assessment-status]');
    let record = parseRecord(ASSESSMENT_KEY, null);
    if (record?.version === '2026-schedule-summary-v1') {
      checkbox.checked = true;
      if (status) status.textContent = `Read receipt saved on this device: ${new Date(record.readAt).toLocaleString('en-AU')}`;
    }
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        const next = { version: '2026-schedule-summary-v1', readAt: new Date().toISOString() };
        if (writeRecord(ASSESSMENT_KEY, next)) {
          record = next;
          if (status) status.textContent = `Read receipt saved on this device: ${new Date(next.readAt).toLocaleString('en-AU')}`;
        } else {
          checkbox.checked = Boolean(record?.version === '2026-schedule-summary-v1');
          if (status) status.textContent = 'This browser could not save the read receipt. Your earlier saved status is unchanged.';
        }
      } else {
        if (removeRecord(ASSESSMENT_KEY)) {
          record = null;
          if (status) status.textContent = 'Not recorded on this device.';
        } else {
          checkbox.checked = Boolean(record?.version === '2026-schedule-summary-v1');
          if (status) status.textContent = 'This browser could not remove the saved read receipt. Your earlier saved status is unchanged.';
        }
      }
    });
  };

  const initialiseVideoPlayers = () => {
    const launches = Array.from(document.querySelectorAll('[data-video-launch]'));
    if (!launches.length) return;

    const closePlayer = (frame, restoreFocus = true) => {
      const launch = frame.querySelector('[data-video-launch]');
      frame.querySelector('iframe')?.remove();
      frame.querySelector('[data-video-close]')?.remove();
      if (launch) {
        launch.hidden = false;
        if (restoreFocus) launch.focus();
      }
    };

    launches.forEach(launch => {
      launch.addEventListener('click', () => {
        const frame = launch.closest('[data-video-frame]');
        const videoId = String(launch.dataset.videoId || '');
        if (!frame || !/^[A-Za-z0-9_-]{11}$/.test(videoId) || frame.querySelector('iframe')) return;

        document.querySelectorAll('[data-video-frame]').forEach(otherFrame => {
          if (otherFrame !== frame && otherFrame.querySelector('iframe')) closePlayer(otherFrame, false);
        });

        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
        iframe.title = launch.dataset.videoTitle || 'Course video';
        iframe.loading = 'eager';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.setAttribute('allow', 'encrypted-media; picture-in-picture; web-share');
        iframe.setAttribute('allowfullscreen', '');

        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'video-close';
        close.dataset.videoClose = '';
        close.textContent = 'Close video';
        close.addEventListener('click', () => closePlayer(frame));

        launch.hidden = true;
        frame.append(iframe, close);
        close.focus();
      });
    });

    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      const close = document.querySelector('[data-video-close]');
      if (close) close.click();
    });
  };

  const initialiseVisualDialog = () => {
    const triggers = Array.from(document.querySelectorAll('[data-open-larger]'));
    if (!triggers.length) return;

    if (typeof HTMLDialogElement === 'undefined') {
      triggers.forEach(trigger => {
        trigger.addEventListener('click', () => window.open(trigger.dataset.imageSrc, '_blank', 'noopener'));
      });
      return;
    }

    const dialog = document.createElement('dialog');
    dialog.className = 'visual-dialog';
    dialog.setAttribute('aria-label', 'Larger teaching visual');
    dialog.innerHTML = '<div class="visual-dialog__panel"><button class="visual-dialog__close" type="button" data-visual-dialog-close>Close</button><img data-visual-dialog-image alt=""><p data-visual-dialog-caption></p></div>';
    document.body.append(dialog);
    const image = dialog.querySelector('[data-visual-dialog-image]');
    const caption = dialog.querySelector('[data-visual-dialog-caption]');
    const close = dialog.querySelector('[data-visual-dialog-close]');
    let lastTrigger = null;

    triggers.forEach(trigger => {
      trigger.addEventListener('click', () => {
        lastTrigger = trigger;
        image.src = trigger.dataset.imageSrc || '';
        image.alt = trigger.dataset.imageAlt || '';
        caption.textContent = trigger.dataset.imageCaption || '';
        dialog.showModal();
        close.focus();
      });
    });
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      dialog.close();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && dialog.open) {
        event.preventDefault();
        dialog.close();
      }
    });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      image.removeAttribute('src');
      lastTrigger?.focus();
    });
  };

  const openHashTarget = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    const drawer = target.matches('details') ? target : target.closest('details');
    if (drawer) drawer.open = true;
    requestAnimationFrame(() => {
      target.scrollIntoView({ block: 'start' });
      const focusTarget = target.matches('details') ? target.querySelector('summary') : target;
      if (focusTarget && !focusTarget.matches('input, textarea, button, a, summary')) focusTarget.tabIndex = -1;
      focusTarget?.focus({ preventScroll: true });
    });
  };

  const initialiseFragmentLinks = () => {
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (!link) return;
      const id = decodeURIComponent(link.getAttribute('href').slice(1));
      const target = document.getElementById(id);
      if (!target) return;
      const drawer = target.matches('details') ? target : target.closest('details');
      if (drawer) drawer.open = true;
      if (location.hash === `#${id}`) {
        requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'start' });
          (target.matches('details') ? target.querySelector('summary') : target)?.focus({ preventScroll: true });
        });
      }
    });
  };

  document.querySelectorAll('[data-year]').forEach(node => { node.textContent = new Date().getFullYear(); });
  initialisePackages();
  initialiseActivities();
  initialisePuzzles();
  initialiseFolio();
  initialiseAssessmentReadReceipt();
  initialiseVideoPlayers();
  initialiseVisualDialog();
  initialiseFragmentLinks();
  updateCourseProgress();
  openHashTarget();
  window.addEventListener('hashchange', openHashTarget);
})();
