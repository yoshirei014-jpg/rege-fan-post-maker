export default {
  async fetch(request, env) {

    // CORS
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    // GET
    if (request.method !== "POST") {
      return json({
        ok: true,
        message: "RE-GE Fan Post Maker API is running."
      });
    }

    try {
      const body = await request.json();

      const impression = body.impression || "";
      const url = body.url || "";
      const heat = body.heat || "普通";
      const style = body.style || "自然なファン投稿";

      // 感想が空の場合
      if (!impression.trim()) {
        return json({
          ok: false,
          error: "日本語の感想を入力してください。"
        }, 400);
      }

      // APIキーが設定されていない場合
      if (!env.OPENAI_API_KEY) {
        return json({
          ok: false,
          error: "OPENAI_API_KEY が設定されていません。"
        }, 500);
      }

      // AIへの指示
      const prompt = `
あなたは日本のアイドル「RE-GE」の海外ファン向けX投稿を作る専門家です。

ユーザーが書いた日本語の感想をもとに、
1回のAI処理で「自然な英語」と「確認用の日本語」を両方作ってください。

【日本語の感想】
${impression}

【関連URL】
${url}

【熱量】
${heat}

【投稿スタイル】
${style}

ルール：
- 海外のファンが実際にXへ投稿しそうな自然な英語にする
- 日本語をそのまま残さない
- 直訳ではなく自然なファンらしい表現にする
- 大げさすぎない
- 絵文字は自然な範囲で使用する
- ハッシュタグは必要なら #REGE を最後につける
- URLは英語投稿の最後にそのまま入れる
- 英語投稿はXにそのまま投稿できる文章にする
- 確認用日本語は、作成した英語の意味を自然な日本語で表現する

必ず次のJSON形式だけで返してください。

{
  "english": "英語投稿",
  "japanese": "日本語確認"
}
`;

      // OpenAI API
      const response = await fetch(
        "https://api.openai.com/v1/responses",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": "Bearer " + env.OPENAI_API_KEY
          },
          body: JSON.stringify({
            model: "gpt-5.6-luna",
            input: prompt,
            store: false
          })
        }
      );

      // OpenAIエラー
      if (!response.ok) {
        const errorText = await response.text();

        return json({
          ok: false,
          error: "OpenAI APIエラー",
          detail: errorText
        }, 500);
      }

      const data = await response.json();

      // AIの回答を取得
      let text = data.output_text || "";

      // output_textがない場合
      if (!text && data.output) {
        text = data.output
          .flatMap(x => x.content || [])
          .map(x => x.text || "")
          .filter(Boolean)
          .join("\n")
          .trim();
      }

      // Markdownの```json```を除去
      text = text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      // JSONとして読み込み
      const result = JSON.parse(text);

      // アプリへ返す
      return json({
        ok: true,
        english: result.english,
        japanese: result.japanese
      });

    } catch (error) {

      return json({
        ok: false,
        error: error.message || "予期しないエラーが発生しました。"
      }, 500);
    }
  }
};


// JSONレスポンス
function json(data, status = 200) {

  return new Response(
    JSON.stringify(data),
    {
      status: status,
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "Access-Control-Allow-Origin": "*"
      }
    }
  );
}
