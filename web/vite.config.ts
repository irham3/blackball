import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": "http://localhost:8787" } },
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [
            { name: "viem", test: /node_modules\/(viem|ox|@noble|abitype)\// },
            { name: "three-core", test: /node_modules\/three\/build\/three\.core/ },
          ] } },
    },
  },
});
