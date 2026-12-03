import { stops, parkOverview } from './trail-stops.js';
import { apiBaseUrl, listApiModels, streamApiReply } from './chat-api.js';

const root = new URL('../', import.meta.url);
const dialog = document.createElement('dialog');
dialog.className = 'nps-inspector';
dialog.setAttribute('aria-labelledby', 'inspector-title');
dialog.innerHTML = `
  <header><h2 id="inspector-title">NPS · AI inspector</h2><form method="dialog"><button>Close</button></form></header>
  <label>Inspect a park<select name="park"></select></label>
  <div class="inspector-source"><img alt=""><div><p class="inspector-caption"></p><a>Read source journal</a></div></div>
  <div class="inspector-log" aria-label="Conversation"></div>
  <form class="ask-inspector">
    <label>Ask about this visit<textarea name="question" rows="2" maxlength="1200" required placeholder="What did Timothy see here?"></textarea></label>
    <label class="attach"><input name="photo" type="checkbox"> Include the park photo (vision model)</label>
    <button type="submit">Ask inspector</button><button type="button" name="stop" hidden>Stop</button>
  </form>
  <p role="status"></p>
  <details><summary>Model connection</summary>
    <p>Use an Ollama server with an installed model. Photo inspection requires a vision model.</p>
    <label>Ollama server<input name="server" type="url" value="http://localhost:11434"></label>
    <label>Model<input name="model" list="nps-models" placeholder="Auto-select installed model"></label>
    <datalist id="nps-models"></datalist><button type="button" class="list-models">List installed models</button>
  </details>`;
document.body.append(dialog);
const el = selector => dialog.querySelector(selector);
const park = el('[name=park]'), server = el('[name=server]'), model = el('[name=model]');
const ask = el('.ask-inspector'), log = el('.inspector-log'), status = el('[role=status]');
const send = ask.querySelector('[type=submit]'), stopButton = ask.elements.stop;
let active, request, opener, history = [], inventoryRequest;
try {
  const saved = JSON.parse(localStorage.getItem('nps-inspector-connection'));
  if (saved) { server.value = saved.server; model.value = saved.model; }
} catch { /* Storage is optional. */ }
for (const stop of stops) park.add(new Option(stop.name, stop.id));

function selectPark(id) {
  active = stops.find(s => s.id === id) ?? stops[0];
  park.value = active.id;
  dialog.dataset.habitat = active.region;
  log.replaceChildren();
  history = [];
  status.textContent = '';
  ask.elements.question.value = '';
  el('.inspector-source img').src = new URL('assets/scenes/' + active.id + '.webp', root);
  el('.inspector-source img').alt = 'Journal photograph from ' + active.name;
  el('.inspector-caption').textContent = active.label + ' · ' + active.habitat;
  el('.inspector-source a').href = new URL('blogs/' + active.id + '.html', root);
}
function message(speaker, text) {
  const row = document.createElement('section'), title = document.createElement('strong'), body = document.createElement('p');
  title.textContent = speaker; body.textContent = text; row.append(title,body);log.append(row);
  log.scrollTop = log.scrollHeight;
  return body;
}
function busy(value) {
  send.disabled = park.disabled = server.disabled = model.disabled = el('.list-models').disabled = value;
  stopButton.hidden = !value;
}
async function listModels(baseUrl, signal) {
  const names = await listApiModels({backend:'ollama',baseUrl},signal);
  if (!names.length) throw new Error('No installed models. Install a model in Ollama, then try again.');
  el('datalist').replaceChildren(...names.map(name => new Option(name,name)));
  return names;
}
el('.list-models').onclick = async () => {
  inventoryRequest?.abort();
  const controller = inventoryRequest = new AbortController();
  try {
    const names = await listModels(apiBaseUrl('ollama',server.value),controller.signal);
    if (!model.value) model.value = names.includes('gemma3:latest') ? 'gemma3:latest' : names[0];
    status.textContent = names.length + ' installed models available.';
  } catch (error) { if (!controller.signal.aborted) status.textContent = error.message; }
};
async function imageData(signal) {
  const photo = el('.inspector-source img');
  await photo.decode();
  signal.throwIfAborted();
  const canvas = document.createElement('canvas');
  canvas.width = photo.naturalWidth; canvas.height = photo.naturalHeight;
  canvas.getContext('2d').drawImage(photo,0,0);
  return canvas.toDataURL('image/jpeg',.9).split(',')[1];
}
async function journalText(signal) {
  const source = await fetch(el('.inspector-source a').href,{signal});
  if (!source.ok) return active.note;
  const doc = new DOMParser().parseFromString(await source.text(),'text/html');
  return [active.note, ...Array.from(doc.querySelectorAll('.thoughts, .entry-date, figcaption'), node => node.textContent.trim())].join('\n').slice(0,9500);
}

ask.onsubmit = async event => {
  event.preventDefault();
  const question = ask.elements.question.value.trim();
  if (!question || request) return;
  inventoryRequest?.abort();
  const controller = request = new AbortController();
  busy(true);status.textContent = 'Connecting to model…';
  let reply;
  try {
    const baseUrl = apiBaseUrl('ollama',server.value);
    if (!model.value.trim()) {
      const names = await listModels(baseUrl,controller.signal);
      model.value = names.includes('gemma3:latest') ? 'gemma3:latest' : names[0];
    }
    try { localStorage.setItem('nps-inspector-connection',JSON.stringify({server:baseUrl,model:model.value})); } catch {}
    const user = {role:'user',content:question};
    if (ask.elements.photo.checked) {
      user.images = [await imageData(controller.signal)];
      user.content = 'Inspect the attached photograph. ' + question;
    }
    const notes = await journalText(controller.signal);
    controller.signal.throwIfAborted();
    const messages = [{role:'system',content:'You are the NPS field journal inspector. Answer in plain text without Markdown. Be brief. Use Timothy’s journal and any attached photo. Distinguish what is visible from what Timothy wrote. For visual questions, describe what you can see in the supplied photograph. Say when neither source provides the requested information.\n'+parkOverview+'\n'+active.name+' — '+active.label+'\n'+notes}, ...history.slice(-6), user];
    message('You',question);reply=message('Inspector','');
    status.textContent = 'Inspecting with ' + model.value + '…';
    await streamApiReply({backend:'ollama',baseUrl,model:model.value.trim()},messages,{
      signal:controller.signal,tokens:320,temperature:.25,
      onText(chunk){if(request===controller){reply.textContent+=chunk;log.scrollTop=log.scrollHeight;}},onMetrics(){}
    });
    controller.signal.throwIfAborted();
    if (!reply.textContent.trim()) throw new Error('The model returned an empty reply. Try another installed model.');
    history.push({role:'user',content:question},{role:'assistant',content:reply.textContent});
    ask.elements.question.value='';status.textContent='Reply complete.';
  } catch(error) {
    if (request===controller) {
      status.textContent=controller.signal.aborted?'Stopped.':error.message+' Check Model connection.';
      if (!controller.signal.aborted) el('details').open=true;
    }
  } finally {
    if (request===controller) {request=undefined;busy(false);}
  }
};
stopButton.onclick = () => request?.abort();
park.onchange = () => selectPark(park.value);
document.querySelectorAll('[data-inspector]').forEach(button => button.addEventListener('click',() => {
  opener = button;
  const id = button.dataset.stop || location.pathname.split('/').pop().replace(/\.html$/,'');
  if (!active || active.id!==id) selectPark(id);
  window.dispatchEvent(new Event('nps-inspecting'));
  dialog.showModal();
  ask.elements.question.focus({preventScroll:true});
}));
dialog.addEventListener('close',() => {
  request?.abort();request=undefined;inventoryRequest?.abort();busy(false);
  if (opener?.getClientRects().length) opener.focus({preventScroll:true});
  else document.querySelector('#trail-tools summary')?.focus({preventScroll:true});
});
