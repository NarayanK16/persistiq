import { bg, footer, title, panel, label, node, arrow, AS, C } from "./common.mjs";
export async function slide05(presentation, ctx) {
  const slide=presentation.slides.add(); bg(slide,ctx); title(slide,ctx,"task cluster 1","Dropout prediction and segmentation created the platform's learner intelligence layer.",5);
  panel(slide,ctx,62,196,510,410,C.white); label(slide,ctx,"Student Dropout Prediction",88,224,350,30,{size:24,color:C.ink,bold:true,typeface:"Aptos Display"});
  node(slide,ctx,"Engagement data",92,284,142,78,C.red,"login, progress,\nassignments"); arrow(slide,ctx,236,323,300,"#93C5FD"); node(slide,ctx,"Random Forest",306,284,142,78,C.blue,"dropout\nprobability"); arrow(slide,ctx,450,323,512,"#93C5FD");
  node(slide,ctx,"Risk output",90,404,164,76,C.red,"Low / Medium / High"); label(slide,ctx,"API: POST /api/ml/predict-dropout\nResult stored in dropout_predictions",282,414,228,54,{size:14,color:C.muted,typeface:"Aptos Mono"});
  await ctx.addImage(slide,{path:`${AS}/page06_img01.png`,left:92,top:502,width:420,height:78,fit:"contain",alt:"Student dropout dashboard screenshot"});
  panel(slide,ctx,642,196,510,410,C.white); label(slide,ctx,"User Segmentation",668,224,320,30,{size:24,color:C.ink,bold:true,typeface:"Aptos Display"});
  node(slide,ctx,"Candidate profile",672,284,150,78,C.teal,"skills, education,\nexperience"); arrow(slide,ctx,824,323,886,"#93C5FD"); node(slide,ctx,"K-Means",892,284,132,78,C.blue,"natural\nclusters"); arrow(slide,ctx,1026,323,1090,"#93C5FD");
  node(slide,ctx,"Personalization",672,404,166,76,C.teal,"downstream modules"); label(slide,ctx,"Input: synthetic_candidate_dataset_5000.csv\nOutput: clustered_users.csv",866,414,230,54,{size:14,color:C.muted,typeface:"Aptos Mono"});
  await ctx.addImage(slide,{path:`${AS}/page09_img01.png`,left:672,top:502,width:420,height:78,fit:"contain",alt:"User segmentation dashboard screenshot"});
  footer(slide,ctx,5); return slide;
}
