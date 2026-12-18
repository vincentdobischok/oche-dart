// Mini-HTTP-Server für Tests mit vielen Reloads (file:// verliert unter Last localStorage-Schreibvorgänge)
const http = require('http'), fs = require('fs');
module.exports = async function serve(file = '/home/user/dartapp/index.html') {
  const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(file).pipe(r); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  return { url: 'http://127.0.0.1:' + server.address().port + '/index.html', close: () => server.close() };
};
