/* Compile the same React journey as a single file://-compatible release. */
const fs=require('fs'),path=require('path'),os=require('os');
process.chdir(path.resolve(__dirname,'..'));
process.env.NODE_ENV='production';
process.env.BABEL_ENV='production';
process.env.DISABLE_ESLINT_PLUGIN='true';
process.env.GENERATE_SOURCEMAP='false';
const webpack=require('webpack');
const config=require('react-scripts/config/webpack.config')('production');
// The offline player substitutes local-only modules for authenticated APIs.
config.cache=false;
const source=path.resolve('src'), isolated=path.join(source,'offline/local.js');
config.entry=path.join(source,'offline/player.jsx');
Object.assign(config.resolve.alias,{'@':source,'@/lib/auth$':isolated,'@/components/CelebrationDownload$':isolated});
config.resolve.alias={'@/lib/auth$':isolated,'@/components/CelebrationDownload$':isolated,...config.resolve.alias};
config.plugins=config.plugins.filter(p=>!['HtmlWebpackPlugin','InterpolateHtmlPlugin','WebpackManifestPlugin','InlineChunkHtmlPlugin'].includes(p.constructor.name));
for(const plugin of config.plugins){
  if(plugin.constructor.name==='DefinePlugin') plugin.definitions['process.env']={NODE_ENV:'"production"',PUBLIC_URL:'""',REACT_APP_BACKEND_URL:'""'};
}
config.plugins.push(new webpack.optimize.LimitChunkCountPlugin({maxChunks:1}));
config.optimization.splitChunks=false;config.optimization.runtimeChunk=false;
config.output.path=fs.mkdtempSync(path.join(os.tmpdir(),'celebration-player-'));
config.output.publicPath='./';config.output.filename='player.js';
config.module.rules.find(r=>r.oneOf).oneOf.unshift({test:/\.glb\.gz$/,type:'asset/inline'},{test:/\.woff2?$/,type:'asset/inline'});
const destination=path.resolve(process.argv[2] || process.env.BUILD_PATH || 'build');
webpack(config,async (err,stats)=>{
  if(err||stats.hasErrors()){console.error(err||stats.toString('errors-only'));process.exitCode=1;return;}
  const out=path.join(destination,'offline');fs.mkdirSync(out,{recursive:true});
  fs.copyFileSync(path.join(config.output.path,'player.js'),path.join(out,'player.js'));
  const cssDir=path.join(config.output.path,'static/css');
  const css=fs.readFileSync(path.join(cssDir,fs.readdirSync(cssDir).find(n=>n.endsWith('.css'))),'utf8');
  fs.writeFileSync(path.join(out,'player.css'),css.replace(/@import\s*(?:url\([^)]*\)|"[^"]*"|'[^']*')\s*;/g,''));
  const art=path.resolve('public/scrapbook');
  const walk=(dir,root=dir)=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(path.join(dir,entry.name),root):[path.relative(root,path.join(dir,entry.name)).split(path.sep).join('/')]);
  const memories=await import('data:text/javascript;base64,'+fs.readFileSync(path.join(source,'lib/memoryThemes.js')).toString('base64'));
  const palettes=Object.fromEntries(Object.entries(memories.memoryThemes).map(([id,style])=>[id,style.colors[0]]));
  const typographyCode=fs.readFileSync(path.join(source,'lib/typography.js'),'utf8');
  const typography=await import('data:text/javascript;base64,'+Buffer.from(typographyCode).toString('base64'));
  const defaults={};
  for(const id of Object.keys(typography.THEME_FONT_DEFAULTS)){
    defaults[id]=Object.fromEntries(typography.TYPOGRAPHY_SLOTS.map(slot=>[slot.id,typography.resolveTypography(slot.id,{},id).fontFamily]));
  }
  const hashes={};
  for(const [prefix,dir] of [['scrapbook',art],['fonts',path.resolve('public/fonts')],['guides',path.resolve('public/guides')],['offline',out]]){
    for(const file of walk(dir)){
      if(file==='manifest.json')continue;
      hashes[prefix+'/'+file]=require('crypto').createHash('sha256').update(fs.readFileSync(path.join(dir,file))).digest('hex');
    }
  }
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({version:2,art:walk(art),defaults,palettes,hashes}));

  console.log('Offline player ready at '+out);
});
