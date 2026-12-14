/**
 * バランスシートアプリ用：クレジットカード利用通知の読み取り（Google Apps Script）
 *
 * しくみ：アプリが開かれたときにこのURLへ問い合わせが来る
 *        → 自分のGmailからカードの利用通知を探す
 *        → 「日付・金額・お店の名前」だけを返す（メール本文そのものは返さない）
 * 常駐サーバーもAIも使わないので、費用は0円です。
 */

// ===== ここだけ書き換えてください =====
const SECRET = 'ここに自分だけの合言葉';   // アプリの設定画面にも同じものを入れる
// カードの利用通知メールを探す条件（Gmailの検索窓と同じ書き方）
const QUERY = '(subject:(ご利用) OR subject:(利用のお知らせ) OR subject:(カード利用) OR subject:(利用速報)) newer_than:60d';
// =====================================

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (SECRET.indexOf('ここに') === 0) return out({ error: 'スクリプトの合言葉がまだ設定されていません' });
  if (p.key !== SECRET) return out({ error: '合言葉が違います' });

  const since = Number(p.since || 0);
  const items = [];
  GmailApp.search(QUERY, 0, 100).forEach(function (thread) {
    thread.getMessages().forEach(function (m) {
      if (m.getDate().getTime() <= since) return;          // 連携を始める前の利用は無視
      const r = parseCard(m.getPlainBody());
      if (!r) return;
      items.push({
        id: m.getId(),
        date: Utilities.formatDate(m.getDate(), 'Asia/Tokyo', 'yyyy-MM-dd'),
        amount: r.amount,
        merchant: r.merchant
      });
    });
  });
  return out({ items: items });
}

// アプリ側と同じ読み取りルール
function parseCard(text) {
  const t = String(text || '').replace(/\r/g, '');
  const am = t.match(/(?:ご?利用金額|ご?利用額|お?支払い?金額|決済金額|ご?請求金額|金額)[^\d¥￥\n]{0,12}[¥￥]?\s*([\d,，]+)\s*円?/);
  if (!am) return null;
  const amount = parseInt(am[1].replace(/[,，]/g, ''), 10);
  if (!amount) return null;
  const mm = t.match(/(?:ご?利用先|ご?利用店舗?名?|加盟店名?|お支払い?先|利用場所)[】\]]?[^\S\n]*[:：]?[^\S\n]*([^\n]+)/);
  const merchant = mm ? mm[1].split(/[【■◇◆]/)[0].trim().slice(0, 40) : '';
  return { amount: amount, merchant: merchant };
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// 動作テスト用：エディタでこの関数を選んで「実行」→ 下の「実行ログ」に結果が出る
function test() {
  Logger.log(doGet({ parameter: { key: SECRET, since: '0' } }).getContent());
}
