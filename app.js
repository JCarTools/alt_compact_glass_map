 window.addEventListener("DOMContentLoaded", ()=>{

    const map = {
      2:"#ico_left",
      3:"#ico_right",
      4:"#ico_fork_left",
      5:"#ico_fork_right",
      6:"#ico_hard_left",
      7:"#ico_hard_right",
      8:"#ico_uturn_left",
      19:"#ico_uturn_right",
      9:"#ico_straight",
      24:"#ico_round",
      55:"#ico_out_round",
      15:"#ico_finish",
      49:"#ico_ferry",
      14:"#ico_radar"

    };

  function setGpsLevel(value){

      const gps = document.getElementById("gpsWidget")
      const hasSignal = value != null && Number.isFinite(Number(value));
      gps.classList.toggle("visible", hasSignal);

      gps.classList.remove(
          "level-1",
          "level-2",
          "level-3",
          "level-4",
          "level-5",
          "low"
      )

      if (!hasSignal) return;

      if(value < 14){
          gps.classList.add("low")
          return
      }

      if(value < 30){
          gps.classList.add("level-1")
          return
      }

      if(value < 50){
          gps.classList.add("level-2")
          return
      }

      if(value < 70){
          gps.classList.add("level-3")
          return
      }

      if(value < 80){
          gps.classList.add("level-4")
          return
      }

      gps.classList.add("level-5")
  }

    //setGpsLevel(25);

    let state = {
        navi:false,
        radar:false
    }

    const panel = document.getElementById("hudPanel");
    const turnUse = document.getElementById("turnUse");
    const dist = document.getElementById("distance");
    //const remainDist = document.getElementById("remainDist");
    const road = document.getElementById("road");
    const limit = document.getElementById("limit");


const hudTop = document.getElementById('hudPanelTop');
const hudRow = document.querySelector('.hud-row');
const routeMap = document.getElementById("routeMap");
const arrivalTime = document.getElementById('arrivalTime');
const remainingTime = document.getElementById('remainingTime');
const arrivalValue = document.getElementById('arrivalValue');
const remainingValue = document.getElementById('remainingValue');
//const turnUseTop = document.getElementById("turnUseTop");
const distanceTop = document.getElementById("distanceTop");
const limitTop = document.getElementById("limitTop");

function formatRemaining(seconds) {
    if (seconds < 60) return '< 1 мин';
    const totalMinutes = Math.round(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (!hours) return `${minutes} мин`;
    return minutes ? `${hours} ч ${minutes} мин` : `${hours} ч`;
}

function updateRouteTime({ naviOn, arrivalTimeMillis, timeToFinishSeconds }) {
    const valid = naviOn && Number.isInteger(arrivalTimeMillis) && arrivalTimeMillis > 0
        && Number.isInteger(timeToFinishSeconds) && timeToFinishSeconds >= 0;
    const arrival = valid ? new Date(arrivalTimeMillis) : null;
    if (!arrival || !Number.isFinite(arrival.getTime())) {
        arrivalTime.hidden = remainingTime.hidden = true;
        arrivalValue.textContent = remainingValue.textContent = '';
        return;
    }

    const clock = String(arrival.getHours()).padStart(2, '0') + ':' + String(arrival.getMinutes()).padStart(2, '0');
    const remaining = formatRemaining(timeToFinishSeconds);
    if (arrivalValue.textContent !== clock) arrivalValue.textContent = clock;
    if (remainingValue.textContent !== remaining) remainingValue.textContent = remaining;
    arrivalTime.hidden = remainingTime.hidden = false;
}

function layout(){
    const dualHud = state.navi && state.radar

    // visibility
    if(state.navi){
        panel.classList.add("show")
        panel.classList.add("visible")
    }else{
        panel.classList.remove("show")
        panel.classList.remove("visible")
    }

    // radar visibility
    if(state.radar){
        hudTop.classList.add("show")
    }else{
        hudTop.classList.remove("show")
    }

    if(state.radar){
        panel.classList.add("both")
    }else{
        panel.classList.remove("both")
    }

    hudRow.classList.toggle("compact-dual", dualHud)
    hudRow.classList.toggle("solo-radar", state.radar && !state.navi)
    hudRow.classList.toggle("solo-navi", state.navi && !state.radar)
    routeMap.classList.toggle("visible", state.navi)
    window.dispatchEvent(new CustomEvent('hud-state', { detail: { ...state } }))
}

function test(){
    document.body.style.background = "#000";
    state.radar = true;
    state.navi = true;
    layout();
    setGpsLevel(65);
}

const liveEvents = new Map();
let demoMode = null;
window.onAndroidEvent = function(type, data) {
    if (type === 'hud' || type === 'GPSSignalQuality') {
        liveEvents.set(type === 'hud' ? data.hudSenderType : type, { type, data });
        if (demoMode) return;
    }
    handleAndroidEvent(type, data);
};
window.HUDDemo = {
    setMode(mode) {
        if (demoMode === mode) return;
        demoMode = mode;
        if (mode) {
            const timeToFinishSeconds = 42 * 60;
            handleAndroidEvent('hud', {
                hudSenderType: 'NAVI', naviOn: mode === 'navigation', turnType: 3,
                turnDist: 350, nextRoad: 'Улица', speedLimit: 60,
                timeToFinishSeconds, arrivalTimeMillis: Date.now() + timeToFinishSeconds * 1000
            });
            handleAndroidEvent('hud', { hudSenderType: 'ARAD', aradarOn: true, remainDist: 500, speedLimit: 60 });
            handleAndroidEvent('GPSSignalQuality', { updateSignalQuality: 85 });
        } else {
            handleAndroidEvent('hud', { hudSenderType: 'NAVI', naviOn: false });
            handleAndroidEvent('hud', { hudSenderType: 'ARAD', aradarOn: false });
            setGpsLevel(null);
            liveEvents.forEach(event => handleAndroidEvent(event.type, event.data));
        }
    }
};
function handleAndroidEvent(type,data){

      if(type === "miniMapFrame"){
        const image = document.getElementById("routeMapImage");
        if(image && data && data.image) image.src = data.image;
        return;
      }

      if(type == "gps"){
        return
      }

      if(type == "GPSSignalQuality"){
        setGpsLevel(data.updateSignalQuality)
        return
      }

      if(type !== "hud") return;
      if(!panel||!hudTop) return;

if ("ARAD" == data.hudSenderType){
      state.radar = data.aradarOn
          layout()

      if(data.aradarOn){

        //turnUseTop.setAttribute("href", map[data.turnType] || "#ico_straight");

        let dis = data.remainDist;

        if(dis<1000){
            distanceTop.innerText = dis  + " m";
        }else{
            distanceTop.innerText = Math.floor(dis / 1000) + " km";
        }

        distanceTop.style.transform = "scale(1.25)";
        setTimeout(()=>distanceTop.style.transform="scale(1)",120);

        limitTop.innerText = data.speedLimit || "";
        hudTop.classList.toggle("urgent", dis < 250);

      }
      else{
        hudTop.classList.remove("urgent")
      }
}

     if ("NAVI" == data.hudSenderType){
        state.navi = data.naviOn
        updateRouteTime(data);
      if(data.naviOn){
        turnUse.setAttribute("href", map[data.turnType] || "#ico_straight");

              const tdis = data.turnDist;
              const rdis = data.remainDist;
              const nextRoad = data.nextRoad;

              let dis = tdis;

              if(dis<1000){
                dist.innerText = dis  + " m";
              }else{
                dist.innerText = Math.floor(dis / 1000) + " km";
              }
/*
              if(dis<1000){
                 remainDist.innerText = "";
                 remainDist.classList.add("hidden")
              }else{
                 remainDist.innerText = Math.floor(rdis / 1000) + " km";
                 remainDist.classList.remove("hidden")
              }
*/

              const iconSvg = turnUse.closest("svg");

              if(data.turnDist < 80){
                iconSvg.style.filter = "drop-shadow(0 0 14px red)";
                panel.classList.add("urgent")
              }else{
                iconSvg.style.filter = "none";
                panel.classList.remove("urgent")
              }

              road.innerText = nextRoad || "";
              limit.innerText = data.speedLimit || "";

      }
      else{
        panel.classList.remove("urgent")
        road.innerText = ""

      }
      layout()
    }
    }


    // The bridge can replay a pending NAVI event as soon as we signal readiness.
    const api = window.androidApi;
    if (!api || new URLSearchParams(location.search).get('preview') === '1') return;
    const token = "SECURE_TOKEN_2025";
    api.onJsReady?.(token);
    api.setMiniMapTheme?.(token, "night");
    api.subscribeMiniMap?.(token);
    window.addEventListener("beforeunload", () => api.unsubscribeMiniMap?.(token));
});
