import { defineMain } from '@storybook/react-vite/node';

// Windows workaround. When the terminal's folder starts with a lowercase drive
// letter ("c:\Learning\...", which VS Code does when the workspace was opened that
// way), the path helper bundled in @storybook/builder-vite compares "C:" with
// "c:", treats them as different drives, and every story fails to load with
// "importers[path] is not a function". Upper-casing the drive letter of the
// current folder before Storybook builds its story list avoids it.
if (process.platform === 'win32') {
  process.chdir(process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase()));
}

export default defineMain({
  "stories": [
    "../src/**/*.mdx",
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"
  ],
  "addons": [
    "@storybook/addon-docs"
  ],
  "framework": "@storybook/react-vite"
});
