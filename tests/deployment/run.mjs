import { client, contracts, finish, options, reporter } from './harness.mjs';
import { api } from './api.mjs';

try{
    const opts=options(process.argv.slice(2)),report=reporter(),start=Date.now();
    if(opts.phase!=='ui')await report.check('runner','API',()=>api({...opts,get:client(opts.origin),validate:contracts(),report}));
    if(opts.phase!=='api')await report.check('runner','Puppeteer',async()=>{
        const {ui}=await import('./browser.mjs');await ui({...opts,report});
    });
    process.exitCode=finish(opts,report,start)?1:0;
}catch(e){console.error(e.message);process.exitCode=1;}
