const fs=require('node:fs'),crypto=require('node:crypto');
const file=require('node:path').join(__dirname,'../index.html');
let html=fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n').replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/i,'');
const hashes=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>! /\bsrc\s*=/.test(m[1])).map(m=>"'sha256-"+crypto.createHash('sha256').update(m[2]).digest('base64')+"'");
const csp=["default-src 'self'", "script-src 'self' "+hashes.join(' ')+" https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com", "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data: blob:", "media-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-src https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/", "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://firebaseappcheck.googleapis.com https://content-firebaseappcheck.googleapis.com https://recaptchaenterprise.googleapis.com https://gradeup-api-staging.aslanihlasov244.workers.dev https://europe-west1-entsprint-1ad47.cloudfunctions.net http://127.0.0.1:9099 http://127.0.0.1:8080 http://127.0.0.1:5001"].join('; ');
html=html.replace('<head>', '<head>\n    <meta http-equiv="Content-Security-Policy" content="'+csp+'">');
fs.writeFileSync(file,html);
console.log('CSP updated: '+hashes.length+' inline hashes. Loopback connections are for demo emulator tests only.');
