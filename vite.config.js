import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// Windows 에서 드라이브 문자 대소문자(D:/d:)가 섞이면 같은 파일이 두 번 묶여
// 상태 저장소가 둘로 갈라진다. 루트를 대문자 드라이브 경로로 고정한다.
const root = path.dirname(fileURLToPath(import.meta.url)).replace(/^[a-z]:/, (d) => d.toUpperCase());

// viteSingleFile: JS·CSS 를 index.html 한 파일에 모두 넣는다.
// → 웹 서버 없이 파일을 더블클릭(file://)해도 실행된다.
export default defineConfig({ root, plugins: [react(), viteSingleFile()], base: './' });
