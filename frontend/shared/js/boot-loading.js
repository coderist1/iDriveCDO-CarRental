/** Runs right after loading.js in <body> — show gate before page paint. */
(function () {
  "use strict";
  var L = window.iDrive && window.iDrive.loading;
  if (L && L.show) L.show();
})();