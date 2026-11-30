/** 채점 언어 코드 → 편집기에 보일 파일 이름 */
export const judgeFilename = (language: string): string => language === 'python' ? 'main.py' : language === 'javascript' ? 'main.js' : 'main.cpp'

/** 채점 언어 코드 → 문법 강조(lowlight) 언어 이름 */
export const judgeHighlightLanguage = (language: string): string => language === 'cpp17' ? 'cpp' : language
