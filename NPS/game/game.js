const generate = document.querySelector('#gen');
const form = document.querySelector('#guessCode');
const code = document.querySelector('#code');
const heading = document.querySelector('#parkContainer');
const feedback = document.querySelector('#feedback');
const counter = document.querySelector('#counter');
const points = document.querySelector('#points');
const site = document.querySelector('#park-site');
let park, tries, score = 0;

function sound(id) {
  const audio = document.getElementById(id);
  audio.volume = 0.25;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

generate.addEventListener('click', () => {
  park = gameData[Math.floor(Math.random() * gameData.length)];
  heading.textContent = park.Name + ' ' + (typeToWord[park.Type] || '');
  tries = 3;
  code.value = feedback.textContent = '';
  counter.textContent = '3 tries left · ';
  form.hidden = false;
  site.hidden = generate.hidden = true;
  sound('sizzle');
  code.focus();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  if (form.hidden) return;
  const answers = park['Park Code'].split('/').map(value => value.trim());
  const guess = code.value.toUpperCase();
  const correct = answers.includes(guess);
  const answer = correct ? guess : answers[0];
  sound(correct ? 'ding' : 'sizzle');
  tries--;
  if (!correct && tries) {
    feedback.textContent = 'Try another code.';
    counter.textContent = tries + (tries === 1 ? ' try left · ' : ' tries left · ');
    code.select();
    return;
  }
  if (correct) points.textContent = 'Points: ' + (++score);
  feedback.textContent = (correct ? 'Correct! ' : 'Out of tries. ') + 'The park code is ' + answer + '.';
  form.hidden = true;
  counter.textContent = '';
  site.href = 'https://www.nps.gov/' + answer.toLowerCase() + '/';
  generate.textContent = 'Generate another park';
  site.hidden = generate.hidden = false;
  generate.focus();
});
