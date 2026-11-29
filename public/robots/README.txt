Robot pictures for Robo IQ Hub
==============================
cards/  - the five programme cards (Jr Engineer, Engineering Level, Coding &
          Game Design, Holiday Camps, Birthdays/Workshop).

Where they appear (set in app/components/RobotArt.tsx, SPOT_ART):
  Sign-in page            - all five cards, fanned out
  Dashboard welcome       - birthdays-workshop.png (waving)
  Thank-you screens       - jr-engineer.png (arms up)
  End-of-term survey      - coding-game-design.png
  Rating page             - engineering.png
  "No sessions"/not found - holiday-camps.png

Outside the sign-in page only the robot is shown: the label at the bottom of
each card is cropped away. To swap a picture, replace the file with one of the
same name (transparent PNG, roughly 300x430, label in the bottom quarter).
