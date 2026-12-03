// 행성 전환 기능 (네비게이션 바 + localStorage 연동)
const PLANET_STORAGE_KEY = 'luna-cosmos-planet';
let audioCtx = null;

// 행성별 홀리스틱 코스믹 SFX (Web Audio API)
function playPlanetSFX(planet) {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const profiles = {
      moon: { freqs: [528, 792], type: 'sine', duration: 1.1, gain: 0.14 },
      saturn: { freqs: [196, 294, 392], type: 'triangle', duration: 1.35, gain: 0.11 },
      mars: { freqs: [396, 594], type: 'sine', duration: 0.9, gain: 0.13, glide: 1.06 },
      neptune: { freqs: [432, 648, 864], type: 'sine', duration: 1.5, gain: 0.1 }
    };

    const p = profiles[planet] || profiles.moon;

    p.freqs.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      osc.type = p.type;
      osc.frequency.setValueAtTime(freq, now + idx * 0.04);
      if (p.glide) {
        osc.frequency.exponentialRampToValueAtTime(freq * p.glide, now + p.duration * 0.6);
      }

      const peak = p.gain / (idx + 1);
      gainNode.gain.setValueAtTime(0.0001, now + idx * 0.04);
      gainNode.gain.exponentialRampToValueAtTime(peak, now + idx * 0.04 + 0.06);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.04 + p.duration);

      osc.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + p.duration + 0.05);
    });
  } catch (_) {
    // 오디오 재생 불가 환경 무시
  }
}

function applyPlanet(planet) {
  const validPlanets = ['moon', 'saturn', 'mars', 'neptune'];
  const target = validPlanets.includes(planet) ? planet : 'moon';
  document.body.dataset.planet = target;

  document.querySelectorAll('.planet-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.planet === target);
  });

  try {
    localStorage.setItem(PLANET_STORAGE_KEY, target);
  } catch (_) {
    // 스토리지 접근 불가 환경 무시
  }
}

// CSV 파서 (큰따옴표 내 쉼표 지원)
function parseCSV(text) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const splitLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = splitLine(lines[0]);
  return lines.slice(1).map((line) => {
    const values = splitLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = values[idx] ?? '';
    });
    return obj;
  });
}

// CSV에서 문제 카드블록 렌더링
async function loadProblemCards() {
  const aside = document.getElementById('problem-cards');
  const container = document.getElementById('problem-card-list');
  if (!aside || !container) return;

  const currentPage = aside.dataset.page || 'index';

  try {
    const res = await fetch('problems.csv');
    if (!res.ok) throw new Error('CSV 로드 실패');
    const csvText = await res.text();
    const rows = parseCSV(csvText).filter((row) => row.page === currentPage);

    container.innerHTML = '';
    rows.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'problem-card';
      card.dataset.answer = item.answer;

      const options = [item.option1, item.option2, item.option3];
      card.innerHTML = `
        <div class="problem-meta">
          <span class="problem-num">${item.num}</span>
          <span class="problem-tag">${item.tag}</span>
        </div>
        <p class="problem-question">${item.question}</p>
        <div class="options">
          ${options
            .map(
              (opt, idx) =>
                `<button type="button" class="option-btn" data-index="${idx}">${opt}</button>`
            )
            .join('')}
        </div>
        <div class="problem-feedback">${item.feedback}</div>
      `;

      const buttons = card.querySelectorAll('.option-btn');
      const feedback = card.querySelector('.problem-feedback');
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          buttons.forEach((b) => b.classList.remove('selected-correct', 'selected-wrong'));
          if (btn.dataset.index === item.answer) {
            btn.classList.add('selected-correct');
          } else {
            btn.classList.add('selected-wrong');
            if (buttons[Number(item.answer)]) {
              buttons[Number(item.answer)].classList.add('selected-correct');
            }
          }
          feedback.classList.add('show');
        });
      });

      container.appendChild(card);
    });
  } catch (err) {
    container.innerHTML = `
      <article class="problem-card">
        <p class="problem-question">problems.csv 파일을 불러올 수 없습니다.</p>
        <p style="font-size: 0.82rem; color: var(--text-muted);">
          로컬 서버(예: VS Code Live Server 또는 <code>python -m http.server</code>)로 실행하면 CSV 문제 카드가 자동으로 표시됩니다.
        </p>
      </article>
    `;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  // 저장된 행성 상태 복원
  let savedPlanet = 'moon';
  try {
    savedPlanet = localStorage.getItem(PLANET_STORAGE_KEY) || 'moon';
  } catch (_) {}
  applyPlanet(savedPlanet);

  // 네비게이션 행성 버튼 클릭 이벤트
  document.querySelectorAll('.planet-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyPlanet(btn.dataset.planet);
      playPlanetSFX(btn.dataset.planet);
    });
  });

  // CSV 기반 문제 카드블록 로드
  loadProblemCards();
});
