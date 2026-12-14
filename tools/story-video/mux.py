# 사용법: python3 mux.py 소리없는.mp4 곡.wav 확인용.mp4
# 소리 없는 영상에 곡을 0:00부터 입혀 싱크 확인용 파일을 만든다(영상은 다시 인코딩하지 않음).
# 그리고 두 파일의 규격(해상도, fps, 프레임 수, 길이, 소리 유무, faststart)을 출력한다.
import sys, subprocess, json

silent, song, out = sys.argv[1:4]
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', silent, '-i', song, '-map', '0:v', '-map', '1:a',
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)


def info(path):
    j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                                   'stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,nb_frames:format=duration',
                                   '-of', 'json', path], capture_output=True, text=True, check=True).stdout)
    head = open(path, 'rb').read(1 << 16)   # faststart면 moov 상자가 파일 앞쪽에 있다
    streams = ', '.join(f"{s['codec_type']}:{s['codec_name']}" + (f" {s['width']}x{s['height']} {s['pix_fmt']} {s['r_frame_rate']} {s['nb_frames']}f" if s['codec_type'] == 'video' else '') for s in j['streams'])
    print(f"{path}: {float(j['format']['duration']):.3f}s  {streams}  faststart={b'moov' in head}")


info(silent); info(out)
