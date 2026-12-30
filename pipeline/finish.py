"""ground.npy (from build_city) -> compressed lightmap"""
import sys, numpy as np
from PIL import Image
a = Image.fromarray(np.load(sys.argv[1])); a.save(sys.argv[2], quality=80)
