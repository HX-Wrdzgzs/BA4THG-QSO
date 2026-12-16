import{isValidCallsign,normalizeCallsign,parsePositiveInt}from'../_lib/http.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const path='/api/qrz-log', size=12;
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors https://www.qrz.com https://qrz.com"};
export async function onRequestGet({request,env}){
 const u=new URL(request.url), q=normalizeCallsign(u.searchParams.get('q')||''), p=parsePositiveInt(u.searchParams.get('page'),1,1,100000);
 let out='<p>输入对方呼号，查询与 BA4THG 的公开归档。此处不实时刷新上游。</p>', status=200;
 if(!q){try{
 const {results=[]}=await env.DB.prepare('SELECT their_callsign,qso_datetime_utc,band,mode FROM qsos WHERE is_public=1 AND deleted_at IS NULL AND my_callsign=? ORDER BY qso_datetime_utc DESC,id DESC LIMIT 10').bind(normalizeCallsign(env.OPERATOR_CALLSIGN||'BA4THG')).all();
 const rows=results.map(r=>'<tr>'+[String(r.qso_datetime_utc??'').replace('T',' ').replace(/(?:\.\d+)?Z$/,''),r.their_callsign,r.band,r.mode].map(v=>'<td>'+esc(v||'—')+'</td>').join('')+'</tr>').join('');
 out='<h2 style="font-size:15px;margin:9px 0 5px">最近 10 条公开通联</h2>'+(rows?'<div class="table"><table><thead><tr><th>UTC</th><th>对方呼号</th><th>波段</th><th>模式</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p>暂无公开归档记录。</p>');
 }catch{status=503;out='<p role="alert">通联归档暂不可用，请稍后再试。</p>'}}
 else if(q&&!isValidCallsign(q)){status=400;out='<p role="alert">呼号格式不正确。</p>'}
 else if(q){try{
 const {results=[]}=await env.DB.prepare('SELECT their_callsign,qso_datetime_utc,frequency_display,band,mode FROM qsos WHERE is_public=1 AND deleted_at IS NULL AND my_callsign=? AND their_callsign=? COLLATE NOCASE ORDER BY qso_datetime_utc DESC,id DESC LIMIT ? OFFSET ?').bind(normalizeCallsign(env.OPERATOR_CALLSIGN||'BA4THG'),q,size+1,(p-1)*size).all();
 const rows=results.slice(0,size).map(r=>'<tr>'+[String(r.qso_datetime_utc??'').replace('T',' ').replace(/(?:\.\d+)?Z$/,''),r.their_callsign,r.frequency_display,r.band,r.mode].map(v=>'<td>'+esc(v||'—')+'</td>').join('')+'</tr>').join('');
 const link=n=>path+'?q='+encodeURIComponent(q)+'&amp;page='+n;
 out=rows?'<div class="table"><table><thead><tr><th>UTC</th><th>对方呼号</th><th>频率</th><th>波段</th><th>模式</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p>这一页没有公开归档记录。</p>';
 out+='<nav aria-label="通联日志翻页">'+(p>1?'<a href="'+link(p-1)+'">上一页</a> ':'')+'第 '+p+' 页'+(results.length>size?' <a href="'+link(p+1)+'">下一页</a>':'')+'</nav>';
 }catch{status=503;out='<p role="alert">通联归档暂不可用，请稍后再试。</p>'}}
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>BA4THG 公开通联日志</title><style>html{color-scheme:light dark;font:14px system-ui,sans-serif}body{margin:9px}form{display:flex;flex-wrap:wrap;gap:6px;align-items:center}input,button{font:inherit;padding:5px 8px}input{max-width:55%}.table{overflow:auto;margin:8px 0}table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:5px;border-bottom:1px solid #8090a050;white-space:nowrap}nav{margin-top:6px}</style><main><form action="'+path+'" method="get"><label for="call">对方呼号</label><input id="call" name="q" value="'+esc(q.slice(0,16))+'" maxlength="16" required><button type="submit">查询</button></form>'+out+'</main></html>';
 return new Response(html,{status,headers});
}
