package qa.capture;
import android.app.Activity;
import android.media.MediaPlayer;
import android.view.*;
import android.widget.FrameLayout;
import android.graphics.Bitmap;
import android.os.*;
import android.util.Log;

// No React, Expo or Media3. P toggles playback, O changes ONLY overlay alpha, C samples the producer.
public class Probe extends Activity implements SurfaceHolder.Callback {
    private final MediaPlayer player = new MediaPlayer();
    private SurfaceView surface;
    private View overlay;
    private boolean shade;
    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout layout = new FrameLayout(this);
        int width = getResources().getDisplayMetrics().widthPixels;
        surface = new SurfaceView(this);
        overlay = new View(this);
        layout.addView(surface,new FrameLayout.LayoutParams(width,width*9/16,Gravity.CENTER));
        layout.addView(overlay,new FrameLayout.LayoutParams(width,width*9/16,Gravity.CENTER));
        surface.getHolder().addCallback(this);
        setContentView(layout);
    }
    public void surfaceCreated(SurfaceHolder holder) {
        try {
            player.setDisplay(holder);
            player.setDataSource("http://127.0.0.1:8765/live.m3u8");
            player.setOnPreparedListener(MediaPlayer::start);
            player.prepareAsync();
        } catch (Exception ex) { throw new IllegalStateException(ex); }
    }
    public void surfaceChanged(SurfaceHolder h,int f,int w,int height) {}
    public void surfaceDestroyed(SurfaceHolder h) { player.setDisplay(null); }
    @Override public void onDestroy() { player.release(); super.onDestroy(); }
    @Override public boolean onKeyDown(int key,KeyEvent event) {
        if (event.getRepeatCount()!=0) return true;
        if (key==KeyEvent.KEYCODE_P) {
            if (player.isPlaying()) player.pause(); else player.start();
        } else if (key==KeyEvent.KEYCODE_O) {
            shade=!shade;
            overlay.setBackgroundColor(shade ? 0x59000000 : 0);
        } else if (key==KeyEvent.KEYCODE_C) {
            Bitmap frame=Bitmap.createBitmap(320,180,Bitmap.Config.ARGB_8888);
            PixelCopy.request(surface,frame,result -> {
                int rows=0;
                for(int y=0;y<180;y++) {
                    int good=0;
                    for(int x=0;x<320;x++) {
                        int c=frame.getPixel(x,y),r=(c>>16)&255,g=(c>>8)&255,b=c&255;
                        int hi=Math.max(r,Math.max(g,b)),lo=Math.min(r,Math.min(g,b));
                        if(hi>150 && hi-lo>105) good++;
                    }
                    if(good>320*.22) rows++;
                }
                Log.i("CaptureProbe","copy="+result+" rows="+rows+" playing="+player.isPlaying()
                    +" alpha="+(shade?89:0)+" position="+player.getCurrentPosition());
                frame.recycle();
            },new Handler(Looper.getMainLooper()));
        } else return super.onKeyDown(key,event);
        return true;
    }
}
