const helpers = require("./helpers");

function loadAndProcess(name) {
  const formatted = helpers.formatName(name);
  const validated = helpers.validate(formatted);
  return validated;
}

function standalone() {
  return "standalone";
}

module.exports = { loadAndProcess, standalone };
