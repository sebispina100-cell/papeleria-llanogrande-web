// Registro insertado de WhatsApp (Embedded Signup) con coexistencia. La página solo MUESTRA el código y los
// identificadores: no guarda ni envía nada a ningún servidor propio. El canje se hace en el servidor.
'use strict';

const SETTINGS = {
  appId: '1893987491932642',   // app «Llanogrande Chats» (dato público)
  configId: '4116758148629270', // Inicio de sesión con Facebook para empresas > Configuraciones
  graphVersion: 'v27.0',
  signupVersion: 'v4',         // 'v4' pide la coexistencia con featureType; 'v5' la trae activada
};

const CODE_SECONDS = 300;
const $ = (id) => document.getElementById(id);

function loginOptions(settings) {
  const extras = settings.signupVersion === 'v5'
    ? { version: 'v5' }
    : { version: 'v4', setup: {}, featureType: 'whatsapp_business_app_onboarding', sessionInfoVersion: '3' };
  return { config_id: settings.configId, response_type: 'code', override_default_response_type: true, extras };
}

function isFacebookOrigin(origin) {
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && (url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com'));
  } catch (error) {
    return false;
  }
}

function setStatus(text) { $('status').textContent = text; }

function record(label, value) { $('log').textContent += label + ' ' + JSON.stringify(value) + '\n'; }

let countdownTimer = null;

function startCountdown() {
  const limit = Date.now() + CODE_SECONDS * 1000;
  clearInterval(countdownTimer);
  const tick = () => {
    const left = Math.max(0, Math.round((limit - Date.now()) / 1000));
    $('countdown').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    if (!left) {
      clearInterval(countdownTimer);
      $('code').value = '';
      setStatus('El código venció. Pulsa «Conectar con Facebook» otra vez.');
    }
  };
  tick();
  countdownTimer = setInterval(tick, 1000);
}

// v4 entrega waba_id; v5 entrega messaging_account_ids. phone_number_id puede no venir en coexistencia.
function showSession(message) {
  const data = message.data || {};
  if (message.event === 'CANCEL') return setStatus('Se canceló en el paso: ' + (data.current_step || 'desconocido') + '.');
  if (message.event === 'ERROR') return setStatus('Meta devolvió un error: ' + (data.error_message || 'sin detalle'));
  const accounts = data.waba_id ? [data.waba_id] : (data.messaging_account_ids || []);
  $('waba').value = accounts.join(', ');
  $('phone').value = data.phone_number_id || '';
  $('result').hidden = false;
  if (message.event !== 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING') {
    setStatus('Atención: Meta no reporta un número de la app WhatsApp Business (' + message.event + '). No sincronices; revisa.');
  }
}

function onMessage(event) {
  if (!isFacebookOrigin(event.origin)) return;
  let message;
  try {
    message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
  } catch (error) {
    return;
  }
  if (!message || message.type !== 'WA_EMBEDDED_SIGNUP') return;
  record('sesión:', message);
  showSession(message);
}

function onLogin(response) {
  const code = response && response.authResponse && response.authResponse.code;
  if (!code) {
    record('inicio de sesión sin código:', { status: response && response.status });
    setStatus('No llegó el código. Si cerraste la ventana antes de «Finalizar», repite.');
    return;
  }
  $('code').value = code;
  $('result').hidden = false;
  setStatus('Código recibido.');
  startCountdown();
}

async function copy(id) {
  const field = $(id);
  field.select();
  await navigator.clipboard.writeText(field.value);
  setStatus('Copiado.');
}

window.addEventListener('message', onMessage);

window.fbAsyncInit = function () {
  window.FB.init({ appId: SETTINGS.appId, autoLogAppEvents: true, xfbml: false, version: SETTINGS.graphVersion });
  if (!SETTINGS.configId) {
    setStatus('Falta el config_id: el botón está desactivado.');
    return;
  }
  $('connect').disabled = false;
  setStatus('Listo.');
};

$('connect').addEventListener('click', () => window.FB.login(onLogin, loginOptions(SETTINGS)));
document.querySelectorAll('[data-copy]').forEach((button) => button.addEventListener('click', () => copy(button.dataset.copy)));
