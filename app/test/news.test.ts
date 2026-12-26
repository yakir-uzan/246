import test from 'node:test';
import assert from 'node:assert/strict';
import { articleLinks, cleanTitle, decode, httpsUrl, ogTag, parseArticle, parseRss } from '../src/news/parse.ts';

test('decode handles named, numeric and CDATA text', () => {
  assert.equal(decode('<![CDATA[a &amp; b &#39;c&#39; &#x22;d&#x22; &quot;e&quot;]]>'), `a & b 'c' "d" "e"`);
  assert.equal(decode('  x\n  y '), 'x y');
  assert.equal(decode(undefined), '');
});

test('httpsUrl keeps https only', () => {
  assert.equal(httpsUrl('//a.co.il/x.jpg'), 'https://a.co.il/x.jpg');
  assert.equal(httpsUrl('http://a.co.il/x.jpg'), 'https://a.co.il/x.jpg');
  assert.equal(httpsUrl('/p.jpg', 'https://a.co.il/z'), 'https://a.co.il/p.jpg');
  assert.equal(httpsUrl('javascript:alert(1)'), '');
  assert.equal(httpsUrl('ftp://a/b'), '');
  assert.equal(httpsUrl(''), '');
});

const RSS = `<rss><channel><item><title><![CDATA[כותרת "א"]]></title><link>https://x.co.il/item/1</link>
<pubDate>Sat, 26 Dec 2026 23:04:00 GMT</pubDate><enclosure url="https://i.co.il/w_300/1.jpg" type="image/jpg"/></item>
<item><title>בלי תמונה</title><link>https://x.co.il/item/2</link><pubDate>Sat, 26 Dec 2026 23:04:00 GMT</pubDate></item>
<item><title>תמונה בתיאור</title><link><![CDATA[https://x.co.il/item/3]]></link><pubDate>Sat, 26 Dec 2026 22:06:36 +0200</pubDate>
<description><![CDATA[<a href='x'><img src='https://i.co.il/3.jpg' alt=''></a>]]></description></item>
<item><title>לא מאובטח</title><link>http://x.co.il/item/4</link><pubDate>Sat, 26 Dec 2026 22:06:36 +0200</pubDate><enclosure url="https://i.co.il/4.jpg"/></item></channel></rss>`;

test('parseRss reads items, applies the clock offset, drops items without a picture', () => {
  const items = parseRss(RSS, 3 * 3600_000);
  assert.equal(items.length, 3);
  assert.equal(items[0]?.title, 'כותרת "א"');
  assert.equal(items[0]?.at, Date.parse('2026-12-26T23:04:00Z') - 3 * 3600_000);
  assert.equal(items[1]?.image, 'https://i.co.il/3.jpg');
  assert.equal(items[1]?.url, 'https://x.co.il/item/3');
  assert.equal(items[2]?.url, 'https://x.co.il/item/4');
});

test('ogTag reads either attribute order', () => {
  assert.equal(ogTag('<meta property="og:title" content="א &amp; ב">', 'og:title'), 'א & ב');
  assert.equal(ogTag(`<meta content='x y' name="article:published_time">`, 'article:published_time'), 'x y');
  assert.equal(ogTag('<meta property="og:image" content="">', 'og:image'), '');
  assert.equal(ogTag('<meta property="og:imagex" content="no">', 'og:image'), '');
});

test('parseArticle needs title, picture and a date', () => {
  const html = `<head><meta property="og:title" content="כתבה | ספורט 1 - מעריב"><meta property="og:image" content="//i.co.il/a.jpg">
<script type="application/ld+json">{"datePublished": "2026-12-26T20:00:00+02:00"}</script></head>`;
  assert.deepEqual(parseArticle(html, 'https://s.co.il/a'), { title: 'כתבה', image: 'https://i.co.il/a.jpg', at: Date.parse('2026-12-26T18:00:00Z') });
  assert.equal(parseArticle('<meta property="og:title" content="x">', 'https://s.co.il/a'), null);
  const og = `<meta property="og:title" content="t"><meta property="og:image" content="https://i/a.jpg"><meta property="article:published_time" content="2026-12-26T10:00:00Z">`;
  assert.equal(parseArticle(og, 'https://s.co.il/')?.at, Date.parse('2026-12-26T10:00:00Z'));
});

test('articleLinks finds, dedupes and caps links per site', () => {
  const one = '<a href="https://www.one.co.il/Article/1.html"><a href="https://www.one.co.il/Article/1.html"><a href="https://www.one.co.il/Article/2.html">';
  assert.deepEqual(articleLinks(one, 'one', 7), ['https://www.one.co.il/Article/2.html', 'https://www.one.co.il/Article/1.html']);
  assert.equal(articleLinks(one, 'one', 1).length, 1);
  const s5 = '<a href="/articles.aspx?FolderID=11158&amp;docID=5"><a href="/articles.aspx?FolderID=413&docID=6">';
  assert.deepEqual(articleLinks(s5, 'sport5'), ['https://www.sport5.co.il/articles.aspx?FolderID=11158&docID=5']);
  const s1 = '<a href="https://sport1.maariv.co.il/israeli-basketball/article/2031698/">';
  assert.deepEqual(articleLinks(s1, 'sport1'), ['https://sport1.maariv.co.il/israeli-basketball/article/2031698/']);
});

test('cleanTitle fixes doubled quotes and site suffixes', () => {
  assert.equal(cleanTitle("''הגיע הזמן"), 'הגיע הזמן');
  assert.equal(cleanTitle("הוא אמר ''כן'' היום"), 'הוא אמר "כן" היום');
  assert.equal(cleanTitle('כותרת - ערוץ הספורט'), 'כותרת');
});
