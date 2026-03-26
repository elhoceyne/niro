import os

def rename_js_to_jsx(root_dir="./src"):
    for foldername, subfolders, filenames in os.walk(root_dir):
        for filename in filenames:
            if filename.endswith(".js") and not filename.endswith(".test.js"):
                old_path = os.path.join(foldername, filename)
                new_filename = filename[:-3] + ".jsx"
                new_path = os.path.join(foldername, new_filename)
                os.rename(old_path, new_path)
                print(f"Renamed: {old_path} → {new_path}")

if __name__ == "__main__":
    rename_js_to_jsx()
