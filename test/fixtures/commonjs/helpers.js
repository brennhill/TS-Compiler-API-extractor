function formatName(name) {
  return name.trim().toLowerCase();
}

function validate(value) {
  return value.length > 0;
}

module.exports = { formatName, validate };
