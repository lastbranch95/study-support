# 学習支援アプリ

GitHub Pagesで動く、スマホ向けの静的Webアプリです。

## 目的

問題・OCR本文・ChatGPT解説・自分メモ・選択肢ごとの理由・復習履歴を一箇所に集約し、学習内容を後から検索・復習しやすくします。

## 技術

- HTML
- CSS
- JavaScript
- localStorage
- GitHub Pages対応

## 使い方

1. `index.html`, `style.css`, `app.js` をGitHubリポジトリに置く
2. GitHub Pagesを有効化
3. スマホのブラウザで開く
4. ホーム画面に追加するとアプリ風に使える

## 注意

データはブラウザのlocalStorageに保存されます。
端末・ブラウザを変えるとデータは共有されません。
定期的にJSON出力でバックアップしてください。

教材スクショやOCR本文は個人利用前提です。公開リポジトリに教材本文やスクショを含めないでください。
