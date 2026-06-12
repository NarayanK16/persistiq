import { bg, footer, title, label, line, C } from "./common.mjs";
export async function slide04(presentation, ctx) {
  const slide=presentation.slides.add(); bg(slide,ctx); title(slide,ctx,"chapter 2","The work matured from single-purpose ML models into an integrated career coach.",4);
  const y=370; line(slide,ctx,90,y,1160,y,"#93C5FD",3);
  const items=[["W1","Dropout\nPrediction",C.red,"early-risk classification"],["W2","User\nSegmentation",C.teal,"K-Means personalization"],["W3","Candidate\nRanking",C.blue,"weighted suitability score"],["W4","Career\nGuidance",C.amber,"role + demand analysis"],["W5-6","Career Intel\n+ XAI",C.green,"unified explainable pipeline"],["W7-8","Autonomous\nCareer Coach",C.violet,"roadmap and progress adaptation"]];
  items.forEach((it,i)=>{const x=105+i*205;ctx.addShape(slide,{left:x,top:y-16,width:32,height:32,fill:it[2],line:ctx.line()});label(slide,ctx,it[0],x-18,y-62,68,22,{size:16,color:C.blue,bold:true,align:"center"});label(slide,ctx,it[1],x-52,y+42,136,56,{size:21,color:C.ink,bold:true,align:"center",typeface:"Aptos Display"});label(slide,ctx,it[3],x-72,y+112,176,34,{size:13,color:C.muted,align:"center"});});
  label(slide,ctx,"Recurring engineering cycle: requirement understanding -> feature engineering -> model/scoring logic -> API design -> dashboard integration -> testing evidence -> documentation.",100,214,1020,54,{size:21,color:C.ink});
  footer(slide,ctx,4); return slide;
}
