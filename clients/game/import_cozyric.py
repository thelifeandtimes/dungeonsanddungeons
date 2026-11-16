"""Import a curated player wardrobe from the user's purchased local archive."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
CHOICES = {
 'Body':['Body_Fair','Body_Tan','Body_Brown'], 'Face':['Dot','Dot_Smile','Angry'],
 'Hair':['Short_Brown','Side_Part_Black','Long_Black','Braid_Gray','Afro_Black'],
 'Tops':['Long_Sleeve_Black','Jacket_Navy','Jacket_Brown','Leather_Armor_Black','Leather_Armor_Olive','Chainmail_Steel','Plate_Armor_Dark'],
 'Outfits':['Cleric_Robe_Cream','Wizard_Robe_Navy','Wizard_Robe_Black','Knight_Armor_Dark','Ninja_Black'],
 'Bottoms':['Pants_Brown','Pants_Black','Greaves_Dark'], 'Shoes':['Boots_Brown','Boots_Black','Sabatons_Dark'],
 'Headwear':['Hood_Black','Hood_Green','Knight_Helmet_Dark','Knight_Helmet_Steel','Witch_Hat_Navy','Bandana_Black'],
 'FacialHair':['Full_Beard_Brown','Full_Beard_Gray','Goatee_Black'],
 'Back':['Cape_Black','Backpack_Brown','Quiver_Brown'],
 'Offhand':['Lantern_Brass','Kite_Shield_Steel','Book_Purple','Bow_Wood'],
 'Weapon':['Pickaxe_Steel','Sword_Steel','Dagger_Steel','Hammer_Steel','Magic_Staff_Blue','Magic_Staff_Green','Wand_Blue','Spear_Steel'],
}


def import_pack(archive=Path('/home/thelifeandtimes/Downloads/PixelCharacterCreator8D.zip')):
    folder=ROOT/'source/cozyric';folder.mkdir(parents=True,exist_ok=True)
    entries=[]
    with ZipFile(archive) as z:
        prefix='PixelCharacterCreator8D/'
        selected=['LICENSE.txt','README.txt','data.json']
        for body in ['Body_A','Body_B']:
            for category,parts in CHOICES.items():
                for part in parts:
                    front=f'Layers/{body}/{category}/{part}.png'
                    assert prefix+front in z.namelist(),front
                    selected.append(front)
                    back=front.replace('.png','_back.png')
                    if prefix+back in z.namelist():selected.append(back)
        for name in selected:
            data=z.read(prefix+name);path=folder/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
            entries.append({'path':str(path.relative_to(ROOT)),'archive_path':prefix+name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
    manifest={'archive_sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'choices':CHOICES,'files':entries}
    (ROOT/'cozyric-sources.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print('Imported',len(entries),'selected CozyRic source files. Full archive remains outside repository.')


if __name__=='__main__':import_pack()
