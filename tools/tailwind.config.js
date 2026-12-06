/** Same theme the page used with the Play CDN, now compiled ahead of time. */
module.exports = {
  content: ['../index.html'],
  theme: { extend: {
    colors: { gold:{DEFAULT:'#FFB703',light:'#FFC629'}, cream:'#1B1B3A', ink:'#1B1B3A', paper:'#FFF6E5', coral:'#FF6B57', teal:'#2EC4B6', lilac:'#B8A1FF', surface:'#FFF6E5', 'muted-brown':'#6B6A8A', success:'#1E9E6A', border:'#1B1B3A', secondary:'#FFEFD0', brand:{DEFAULT:'#3A3F99',dark:'#2A2D73'} },
    fontFamily: { display:['Fredoka','Nunito','ui-rounded','sans-serif'], body:['Nunito','ui-rounded','sans-serif'], accent:['Nunito','ui-rounded','sans-serif'] },
    keyframes: {
      stripLeft:{'0%':{transform:'translateZ(0)'},'100%':{transform:'translate3d(-50%,0,0)'}},
      stripRight:{'0%':{transform:'translate3d(-50%,0,0)'},'100%':{transform:'translateZ(0)'}},
      floatUp:{'0%':{opacity:0,transform:'translateY(20px)'},'100%':{opacity:1,transform:'translateY(0)'}},
    },
    animation: { 'strip-left':'stripLeft 70s linear infinite', 'strip-right':'stripRight 70s linear infinite', 'float-up':'floatUp .5s ease-out forwards' }
  }},
  plugins: [],
};
