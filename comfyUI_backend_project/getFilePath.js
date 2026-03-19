function getFilePath(promptId) {
  // response[promptId].outputs[number].images[]
  const fileName = `ComfyUI_${promptId}.png`;
  return `C:\\Users\\Boby\\Documents\\ComfyUI\\output\\${fileName}`;
}

module.exports = getFilePath;