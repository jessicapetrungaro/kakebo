import { defineConfig } from 'vitest/config';

// Test delle regole di Firestore (firestore.rules) contro l'emulatore: girano in Node, separati da quelli
// dell'app (npm test, jsdom). Si lanciano con npm run test:regole, che accende e spegne l'emulatore.
export default defineConfig({
  test: {
    include: ['regole/**/*.spec.ts'],
    environment: 'node',
    // Un solo file alla volta: tutti i test usano lo stesso emulatore, che viene svuotato prima di ognuno
    fileParallelism: false,
    testTimeout: 15000,
  },
});
