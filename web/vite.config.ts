import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // The first page quotes the contract from its source file, one folder up.
  server: { fs: { allow: [".."] }, proxy: { "/api": "http://localhost:8787" } },
  build: {
    rolldownOptions: {
      input: ["index.html", "404.html"],
      output: { codeSplitting: { groups: [
            { name: "viem", test: /node_modules\/(viem|ox|@noble|abitype)\// },
            { name: "three-core", test: /node_modules\/three\/build\/three\.core/ },
          ] } },
    },
  },
});
