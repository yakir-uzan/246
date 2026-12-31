package qa.surface;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.*;
import android.util.Log;
import android.view.*;

// Test-only instrumentation. Read the actual Expo surface; never change its visibility or playback.
public final class SurfaceObserver extends Instrumentation {
    private Handler main;
    private Activity activity;
    private SurfaceView cached;
    private final Bitmap image=Bitmap.createBitmap(160,90,Bitmap.Config.ARGB_8888);
    private final int[] pixels=new int[160*90];

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        main=new Handler(Looper.getMainLooper());
        start();
    }
    @Override public void onStart() {
        String pkg=getTargetContext().getPackageName();
        Intent launch=new Intent(Intent.ACTION_MAIN).setClassName(pkg,pkg+".MainActivity")
            .addCategory(Intent.CATEGORY_LAUNCHER).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity=startActivitySync(launch);
        main.post(this::sample);
    }
    private SurfaceView find(View v) {
        if (v instanceof SurfaceView && v.isShown() && v.getWidth()>100 &&
            ((SurfaceView)v).getHolder().getSurface().isValid()) return (SurfaceView)v;
        if (v instanceof ViewGroup) {
            ViewGroup group=(ViewGroup)v;
            for(int i=0;i<group.getChildCount();i++){
                SurfaceView s=find(group.getChildAt(i));
                if(s!=null) return s;
            }
        }
        return null;
    }
    private void sample() {
        if(activity.isDestroyed()) return;
        if(cached==null || !cached.isShown() || !cached.getHolder().getSurface().isValid())
            cached=find(activity.getWindow().getDecorView());
        SurfaceView surface=cached;
        if(surface==null){main.postDelayed(this::sample,100);return;}
        long request=SystemClock.elapsedRealtime();
        try {
            PixelCopy.request(surface,image,status->{
                int rows=0;
                if(status==PixelCopy.SUCCESS) {
                    image.getPixels(pixels,0,160,0,0,160,90);
                    for(int y=0;y<90;y++){
                        int n=0;
                        for(int x=0;x<160;x++){
                            int c=pixels[160*y+x],r=(c>>16)&255,g=(c>>8)&255,b=c&255;
                            int hi=Math.max(r,Math.max(g,b)),lo=Math.min(r,Math.min(g,b));
                            if(hi>150 && hi-lo>105)n++;
                        }
                        if(n>160*.22)rows++;
                    }
                }
                Log.i("SurfaceRead","sample "+request+" "+SystemClock.elapsedRealtime()+" "+
                    status+" "+rows+" "+surface.getAlpha()+" "+surface.isShown()+" "+
                    System.identityHashCode(surface));
                main.postDelayed(this::sample,73);
            },main);
        } catch (IllegalArgumentException e) {
            Log.e("SurfaceRead","invalid surface",e);
            main.postDelayed(this::sample,100);
        }
    }
}
