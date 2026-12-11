// ZA-048 bench stand. Millimetres. Edit "part" to export an individual STL.
// Printed pieces are returned flat on the print bed; assembly positions use
// +X toward the antenna nose, +Y across the board and +Z up from the bench.
part = "assembly"; // [assembly, base, mast, carrier, clamp, pin, socket_sample]
pose = "vertical"; // [vertical, horizontal, upright]
socket_clearance = 0.40;  // clearance per face on a 24 mm square stem
pin_bore = 5.8;          // across flats of the two crossing key holes
$fn = 40;
e = 0.04;
stem = 24;
insertion = 29.6;
seat = 34;
axis_z = 162;
face_x = 18;
jaw_y = 36;

module chamfer_square(w,c) {
    d = w/2;
    polygon([[-d+c,-d],[d-c,-d],[d,-d+c],[d,d-c],
             [d-c,d],[-d+c,d],[-d,d-c],[-d,-d+c]]);
}
module round_rect(w,h,r) {
    offset(r=r) square([w-2*r,h-2*r],center=true);
}
module along_x() { multmatrix([[0,0,1,0],[1,0,0,0],[0,1,0,0],[0,0,0,1]]) children(); }
module along_y() { rotate([-90,0,0]) children(); }
module prism_x(x,l) { translate([x,0,0]) along_x() linear_extrude(l) children(); }
module slot2d(a,b,r) { hull() for(p=[a,b]) translate(p) circle(r=r); }
module strip(a,b,r,z,h) {
    translate([0,0,z]) linear_extrude(h) slot2d(a,b,r);
}
module taper_post(w0,w1,z0,z1,bevel) {
    hull() {
        translate([0,0,z0]) linear_extrude(e) chamfer_square(w0,bevel);
        translate([0,0,z1-e]) linear_extrude(e) chamfer_square(w1,bevel);
    }
}
module key_channel(length) {
    linear_extrude(length) chamfer_square(pin_bore,1.1);
}
module stem_z() {  // inserted end at z=-insertion; seat at z=0
    difference() {
        union() {
            taper_post(stem-2.4,stem,-insertion,-insertion+1.6,1.6);
            translate([0,0,-insertion+1.5]) linear_extrude(insertion-1.5+e)
                chamfer_square(stem,1.6);
        }
        translate([-16,0,-15]) along_x() key_channel(32);
        translate([0,-16,-15]) along_y() key_channel(32);
    }
}
module socket_z() {
    w = stem+2*socket_clearance;
    translate([0,0,-30]) linear_extrude(30+2*e) chamfer_square(w,1.5);
    taper_post(w,w+1.8,-1.15,e,1.5);
}
module pad2d(x,y,r,z,h) { translate([x,y,z]) cylinder(r=r,h=h); }

module base() {
    difference() {
        union() {
            for(s=[-1,1]) {
                hull() {
                    pad2d(-59, s*60, 14, 0, 8);
                    pad2d(0, s*13, 14, 0, 9);
                }
                hull() {
                    pad2d(0, s*13, 15, 0, 9);
                    pad2d(132, s*65, 12, 0, 7);
                }
                // Two low diagonal ribs run from the socket toward the feet.
                for(p=[[-53,s*55],[110,s*57]]) hull() {
                    pad2d(p[0],p[1],4,5,3);
                    pad2d(p[0]<0 ? -14:16,s*12,5,5,15);
                }
            }
            // Rear crossbar braces the two tether eyes. The forward arms stay open.
            strip([-59,-60],[-59,60],6.3,0,6.5);
            translate([0,0,0]) linear_extrude(34) round_rect(44,44,4);
        }
        translate([0,0,seat]) socket_z();
        translate([0,-26,seat-15]) along_y() key_channel(52);
        for(s=[-1,1]) {
            for(d=[-4.8,4.8]) translate([-59,s*60+d,-1]) linear_extrude(12)
                round_rect(12,4.5,1.7);
            // Underside clearance keeps a 10 mm soft strap off the work surface.
            translate([-59,s*60,-1]) linear_extrude(3.2) round_rect(15,15,2);
        }
    }
}

module mast_outer() {
    // A continuous flat back lets the complete mast print on its broad face.
    prism_x(-12,30) hull() {
        for(s=[-1,1]) translate([s*25,seat+4]) circle(r=4);
        for(s=[-1,1]) translate([s*10,axis_z-20]) circle(r=6);
    }
    prism_x(-12,30) hull() {
        for(s=[-1,1]) translate([s*11,axis_z-27]) circle(r=5);
        translate([0,axis_z]) round_rect(44,44,5);
    }
}
module mast() {
    difference() {
        union() {
            mast_outer();
            translate([0,0,seat]) stem_z();
        }
        prism_x(-13,32) hull() {
            for(s=[-1,1]) translate([s*10,seat+19]) circle(r=4.8);
            translate([0,axis_z-39]) circle(r=4);
        }
        translate([face_x,0,axis_z]) rotate([0,90,0]) socket_z();
        translate([face_x-15,0,axis_z-30]) key_channel(58);
    }
}

module shoe_plan() {
    translate([12,0]) round_rect(24,94,4);
    for(s=[-1,1]) hull() {
        translate([19,s*jaw_y]) circle(r=11);
        translate([82,s*jaw_y]) circle(r=7.5);
    }
}
module carrier() {
    difference() {
        union() {
            rotate([0,90,0]) stem_z();
            translate([0,0,4]) linear_extrude(8) shoe_plan();
            // Deep shoulder transfers bending moment from the thin fingers to the stem.
            hull() {
                translate([0,-11,-11.5]) cube([3,22,23.5]);
                translate([13,-24,3.7]) cube([7,48,6]);
            }
            for(s=[-1,1]) hull() {
                translate([8,s*jaw_y-3,0.8]) cube([11,6,7]);
                translate([75,s*jaw_y-2,7]) cube([9,4,3]);
            }
        }
        for(s=[-1,1]) {
            translate([12,s*jaw_y,-2]) cylinder(d=4.6,h=18);
            // Nut enters from the underside and seats against the flat at z=7.0.
            translate([12,s*jaw_y,-6]) cylinder(d=7.3/cos(30),h=13,$fn=6);
        }
    }
}
module clamp_local() {  // identical upper jaws, centred at y=0
    difference() {
        union() {
            translate([0,0,15]) linear_extrude(6.8) hull() {
                translate([7,0]) circle(r=7);
                translate([36,0]) round_rect(17,16,3.2);
            }
            // Two small rocker features: heel takes the screw load, step locates PCB edge.
            translate([3,-6,12]) cube([4.2,12,3.1]);
            translate([18.2,-6.5,12.35]) cube([3.8,13,2.8]);
        }
        translate([12,0,10]) cylinder(d=5.1,h=16);
    }
}
module lock_pin() {  // +X insertion; broad, flat paddle is easy to pull out by hand
    union() {
        prism_x(-7,7.1) scale([2.5,1]) chamfer_square(5.0,0.8);
        prism_x(-e,44.55) chamfer_square(5.0,0.8);
        hull() {
            prism_x(44.45,e) chamfer_square(5.0,0.8);
            prism_x(46-e,e) chamfer_square(3.6,0.65);
        }
    }
}
module socket_sample() { // sample collar accepts the real carrier or mast stem
    difference() {
        linear_extrude(9) round_rect(32,32,2.5);
        translate([0,0,9]) socket_z();
    }
}
module assembled_carrier() {
    color("#E26C38") carrier();
    for(s=[-1,1]) color("#4D5553") translate([0,s*jaw_y,0]) clamp_local();
}
module assembly() {
    color("#E26C38") base();
    color("#454D4F") translate([0,-22.1,seat-15]) rotate([0,0,90]) lock_pin();
    if(pose=="upright") {
        translate([0,0,seat]) rotate([0,-90,0]) assembled_carrier();
    } else {
        color("#E26C38") mast();
        color("#454D4F") translate([face_x-15,0,axis_z+22.1]) rotate([0,90,0]) lock_pin();
        translate([face_x,0,axis_z]) rotate([pose=="vertical" ? 90:0,0,0]) assembled_carrier();
    }
}
if(part=="base") base();
else if(part=="mast") translate([0,0,12]) rotate([0,-90,0]) mast();
else if(part=="carrier") translate([0,0,12]) rotate([180,0,0]) carrier();
else if(part=="clamp") translate([0,0,21.8]) rotate([180,0,0]) clamp_local();
else if(part=="pin") translate([0,0,2.5]) lock_pin();
else if(part=="socket_sample") socket_sample();
else assembly();
