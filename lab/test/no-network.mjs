// Importé en tête de chaque test : toute tentative de requête réseau fait échouer le test.
globalThis.fetch = async (url) => {
  throw new Error(`Requête réseau interdite dans les tests unitaires : ${url}`);
};
