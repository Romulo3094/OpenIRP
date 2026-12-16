// Controles obligatorios por paso. La API decide; estas comprobaciones solo adelantan el error a quien edita.
export const controlLimits = Object.freeze({ controls: 3, text: 160, beforeAction: 100, source: 200, terms: 3, term: 40 });
export const controlFields = [
  ['text', 'Control', 160, 'Qué debe hacerse siempre en este paso. Ejemplo: Comprobar la identidad de la persona titular.'],
  ['beforeAction', 'Antes de', 100, 'La acción que no debe hacerse sin este control. Ejemplo: restituir el acceso.'],
  ['terms', 'Palabras que la respuesta de la IA debe incluir', 126, 'De una a tres, separadas por comas y tomadas del control. Ejemplo: identidad.'],
  ['source', 'Fuente', 200, 'Guía, norma o política que respalda el control.']
];

const plain = value => value.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
const line = (value, max) => typeof value === 'string' && value.trim() && value.length <= max && !/[\p{Cc}\p{Cs}<>\u2028\u2029\u{10000}-\u{10FFFF}]/u.test(value);

/** Misma regla que la API: admite plurales y flexiones cortas de cada palabra del término. */
function contains(text, term) {
  const words = plain(term).split(/[\s-]+/).filter(Boolean)
    .map(word => word.slice(0, Math.max(Math.min(word.length, 4), Math.ceil(word.length * .75))));
  return new RegExp('(?<![\\p{L}\\p{N}_])' + words.join('[\\p{L}\\p{N}_]*[\\s-]+'), 'u').test(plain(text));
}

export function validStepControls(controls) {
  return Array.isArray(controls) && controls.length <= controlLimits.controls && controls.every(control =>
    ['text', 'beforeAction', 'source'].every(key => line(control?.[key], controlLimits[key])) &&
    Array.isArray(control.terms) && control.terms.length >= 1 && control.terms.length <= controlLimits.terms &&
    control.terms.every(term => line(term, controlLimits.term)));
}

/** Deja los controles listos para enviar o lanza un error que señala el control y el campo. */
export function checkStepControls(controls, code) {
  const fail = (message, control, field) => { throw Object.assign(new Error(message), { control, field }); };
  if (controls.length > controlLimits.controls) fail(`${code} admite hasta ${controlLimits.controls} controles.`, controls.length - 1, 'text');
  const seen = new Set();
  return controls.map((control, index) => {
    for (const [key, label] of controlFields) {
      if (key !== 'terms' && !line(control[key], controlLimits[key])) {
        fail(`«${label}» requiere entre 1 y ${controlLimits[key]} caracteres en una sola línea, sin los signos < ni >.`, index, key);
      }
    }
    const terms = control.terms.map(term => term.trim()).filter(Boolean);
    if (!terms.length || terms.length > controlLimits.terms || new Set(terms.map(plain)).size !== terms.length ||
        !terms.every(term => term.length <= controlLimits.term && /^[\p{L}\p{N}]{3}[\p{L}\p{N} -]*$/u.test(term))) {
      fail('Indica de una a tres palabras o expresiones distintas, de al menos tres letras y separadas por comas.', index, 'terms');
    }
    const foreign = terms.find(term => !contains(control.text, term));
    if (foreign) fail(`«${foreign}» no aparece en el texto del control.`, index, 'terms');
    const text = control.text.trim();
    if (seen.has(plain(text))) fail('Este control está repetido en el paso.', index, 'text');
    seen.add(plain(text));
    return { text, beforeAction: control.beforeAction.trim(), source: control.source.trim(), terms };
  });
}

export function stepsWithoutControl(steps) {
  return steps.filter(step => step.requiresApproval && !step.controls?.length).map(step => step.code);
}

export const controlText = control => `${control.text}, antes de ${control.beforeAction}.`;
export const controlDetail = control => `Fuente: ${control.source} · Se comprueba en la respuesta de la IA: ${control.terms.join(', ')}`;
