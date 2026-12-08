/*
 * IPL 2027 mock auction data.
 * Source: BCCI auction register (3 Dec 2026) and franchise retention lists (17 Nov 2026),
 * as reported publicly. Prices are in ₹ lakh. Unofficial fan project.
 *
 * Roles: BAT batter, WK wicketkeeper, AR all-rounder, PACE fast bowler, SPIN spinner.
 */
(function () {
  // set code | name | country | role | C/U/A | base price (lakh)
  const REGISTER = `
BA1|Bevon Jacobs|New Zealand|Batter|C|200
BA1|Daryl Mitchell|New Zealand|Batter|C|200
BA1|Jake Fraser-McGurk|Australia|Batter|C|200
BA1|Karun Nair|India|Batter|C|75
BA1|Pathum Nissanka|Sri Lanka|Batter|C|75
BA1|Shimron Hetmyer|West Indies|Batter|C|200
BA1|Sineth Jayawardena|Sri Lanka|Batter|C|75
AL1|Ben Stokes|England|All-rounder|C|200
AL1|Deepak Hooda|India|All-rounder|C|75
AL1|Dian Forrester|South Africa|All-rounder|C|75
AL1|Duan Jansen|South Africa|All-rounder|C|100
AL1|Nathan Smith|New Zealand|All-rounder|C|100
AL1|Rachin Ravindra|New Zealand|All-rounder|C|200
AL1|Shamar Springer|West Indies|All-rounder|C|75
AL1|Wanindu Hasaranga|Sri Lanka|All-rounder|C|200
WK1|Connor Esterhuizen|South Africa|Wicketkeeper|C|75
WK1|Kusal Mendis|Sri Lanka|Wicketkeeper|C|100
WK1|Rahul Tripathi|India|Wicketkeeper|C|75
WK1|Shai Hope|West Indies|Wicketkeeper|C|200
FA1|Akash Deep|India|Bowler|C|100
FA1|Anrich Nortje|South Africa|Bowler|C|200
FA1|Avesh Khan|India|Bowler|C|200
FA1|Deepak Chahar|India|Bowler|C|200
FA1|Jaydev Unadkat|India|Bowler|C|100
FA1|Matheesha Pathirana|Sri Lanka|Bowler|C|200
FA1|Trent Boult|New Zealand|Bowler|C|200
FA1|Tushar Deshpande|India|Bowler|C|100
SP1|Allah Mohammad Ghazanfar|Afghanistan|Bowler|C|150
SP1|Arab Gul|Afghanistan|Bowler|C|75
SP1|Maheesh Theekshana|Sri Lanka|Bowler|C|100
SP1|Mujeeb Ur Rahman|Afghanistan|Bowler|C|200
UBA1|Himmat Singh|India|Batter|U|30
UBA1|Mahipal Lomror|India|Batter|U|40
UBA1|Nitish Rana|India|Batter|U|50
UBA1|Pukhraj Mann|India|Batter|U|30
UBA1|Sahil Parakh|India|Batter|U|30
UBA1|Shahrukh Khan|India|Batter|U|30
UBA1|Uday Saharan|India|Batter|U|30
UBA1|Yash Dhull|India|Batter|U|30
UAL1|Khilan Patel|India|All-rounder|U|30
UAL1|Krish Bhagat|India|All-rounder|U|30
UAL1|M Hemanth Reddy|India|All-rounder|U|30
UAL1|Manvanth Kumar|India|All-rounder|U|30
UAL1|Nehal Wadhera|India|All-rounder|U|30
UAL1|Prashant Veer|India|All-rounder|U|30
UAL1|Sukhdeep Singh Bajwa|India|All-rounder|U|30
UAL1|Vikalp Tiwari|India|All-rounder|U|30
UWK1|Abishek Porel|India|Wicketkeeper|U|40
UWK1|Bipin Saurabh|India|Wicketkeeper|U|30
UWK1|Mohammed Azharuddeen|India|Wicketkeeper|U|30
UWK1|Ravi Singh|India|Wicketkeeper|U|30
UWK1|SDNV Prasad|India|Wicketkeeper|U|30
UWK1|Siddharth Joon|India|Wicketkeeper|U|30
UWK1|Tejasvi Dahiya|India|Wicketkeeper|U|30
UWK1|Yash Dalal|India|Wicketkeeper|U|30
UFA1|Abhilash Shetty|India|Bowler|U|30
UFA1|Mohammed Izhar|India|Bowler|U|30
UFA1|Money Grewal|India|Bowler|U|30
UFA1|Naman Tiwari|India|Bowler|U|30
UFA1|Onkar Tarmale|India|Bowler|U|30
UFA1|Pratyush Kumar|India|Bowler|U|30
UFA1|Raj Limbani|India|Bowler|U|30
UFA1|Satyanarayana Raju|India|Bowler|U|30
USP1|Badal Rawat|India|Bowler|U|30
USP1|Balipaudi Yeswanth|India|Bowler|U|30
USP1|Gurdeep Singh Sodhi|India|Bowler|U|30
USP1|Kartik Chadha|India|Bowler|U|30
USP1|Kumar Kartikeya|India|Bowler|U|30
USP1|Mayank Markande|India|Bowler|U|30
USP1|Satvik Deswal|India|Bowler|U|30
USP1|Shivam Shukla|India|Bowler|U|30
AL2|Dan Lawrence|England|All-rounder|C|200
AL2|James Coles|England|All-rounder|C|75
AL2|Keemo Paul|West Indies|All-rounder|C|150
AL2|Michael Bracewell|New Zealand|All-rounder|C|200
AL2|Nikhil Chaudhary|Australia|All-rounder|C|100
AL2|Tom Curran|England|All-rounder|C|200
AL2|Wiaan Mulder|South Africa|All-rounder|C|200
AL2|Will Sutherland|Australia|All-rounder|C|75
FA2|Kuldeep Sen|India|Bowler|C|75
FA2|Mahli Beardman|Australia|Bowler|C|200
FA2|Riley Meredith|Australia|Bowler|C|150
FA2|Shamar Joseph|West Indies|Bowler|C|75
FA2|Shivam Mavi|India|Bowler|C|75
FA2|Sonny Baker|England|Bowler|C|200
FA2|Spencer Johnson|Australia|Bowler|C|200
FA2|Umran Malik|India|Bowler|C|75
UBA2|Aaryavir Sehwag|India|Batter|U|30
UBA2|Abhinav Manohar|India|Batter|U|30
UBA2|Ashwin Hebbar|India|Batter|U|30
UBA2|Atharva Taide|India|Batter|U|30
UBA2|Balasubramaniam Sachin|India|Batter|U|30
UBA2|Kodimela Himateja|India|Batter|U|30
UBA2|Shikhar Mohan|India|Batter|U|30
UBA2|Vihaan Malhotra|India|Batter|U|30
UAL2|Emanjot Singh Chahal|India|All-rounder|U|30
UAL2|Karan Lal|India|All-rounder|U|30
UAL2|Mangesh Yadav|India|All-rounder|U|30
UAL2|Md Kounain Quraishi|India|All-rounder|U|30
UAL2|Nachiket Bhute|India|All-rounder|U|30
UAL2|Samant Jakhar|India|All-rounder|U|30
UAL2|Sanvir Singh|India|All-rounder|U|30
UAL2|Yudhvir Singh|India|All-rounder|U|30
UWK2|Andries Gous|USA|Wicketkeeper|A|50
UWK2|Aryan Juyal|India|Wicketkeeper|U|30
UWK2|Harvansh Pangalia|India|Wicketkeeper|U|30
UWK2|Harvik Desai|India|Wicketkeeper|U|30
UWK2|Kunal Chandela|India|Wicketkeeper|U|30
UWK2|Kunal Singh Rathore|India|Wicketkeeper|U|30
UWK2|Robin Minz|India|Wicketkeeper|U|30
UWK2|Ruchit Ahir|India|Wicketkeeper|U|30
UFA2|Chetan Sakariya|India|Bowler|U|30
UFA2|Harsh Raj|India|Bowler|U|30
UFA2|Ishant Sharma|India|Bowler|U|50
UFA2|M Nidheesh|India|Bowler|U|30
UFA2|Rishabh Rajput|India|Bowler|U|30
UFA2|Safyan Patel|India|Bowler|U|30
UFA2|Simarjeet Singh|India|Bowler|U|30
UFA2|Vivek Shelar|India|Bowler|U|30
USP2|Amit Kumar|India|Bowler|U|30
USP2|Jhathavedh Subramanyan|India|Bowler|U|30
USP2|Karthik B Nair|India|Bowler|U|30
USP2|Mohit Rathee|India|Bowler|U|30
USP2|Rahul Bhutra|India|Bowler|U|30
USP2|Rohan Bhutra|India|Bowler|U|30
USP2|Vignesh Puthur|India|Bowler|U|30
USP2|Vishal Nishad|India|Bowler|U|30
AL3|Daniel Sams|Australia|All-rounder|C|150
AL3|David Wiese|South Africa|All-rounder|C|150
AL3|Matthew Forde|West Indies|All-rounder|C|125
AL3|Mohammad Nabi|Afghanistan|All-rounder|C|100
AL3|Nqobani Mokoena|South Africa|All-rounder|C|75
AL3|Roston Chase|West Indies|All-rounder|C|75
FA3|Adam Milne|New Zealand|Bowler|C|200
FA3|Blessing Muzarabani|Zimbabwe|Bowler|C|75
FA3|Dilshan Madushanka|Sri Lanka|Bowler|C|75
FA3|Fazalhaq Farooqi|Afghanistan|Bowler|C|200
FA3|Gerald Coetzee|South Africa|Bowler|C|200
FA3|Ottneil Baartman|South Africa|Bowler|C|100
FA3|Umesh Yadav|India|Bowler|C|100
FA3|Will O'Rourke|New Zealand|Bowler|C|200
UBA3|Ajay Mandal|India|Batter|U|30
UBA3|Aman Mokhade|India|Batter|U|30
UBA3|Ankit Kumar|India|Batter|U|30
UBA3|Anmolpreet Singh|India|Batter|U|30
UBA3|Jay Jain|India|Batter|U|30
UBA3|Manan Vohra|India|Batter|U|30
UBA3|Paul Walter|England|Batter|U|50
UBA3|Rahul Kumar|India|Batter|U|30
UAL3|Arjun Rajput|India|All-rounder|U|30
UAL3|Ayush Vartak|India|All-rounder|U|30
UAL3|Deepesh Devendran|India|All-rounder|U|30
UAL3|Kartik Yadav|India|All-rounder|U|30
UAL3|Mohit Ulva|India|All-rounder|U|30
UAL3|R S Ambrish|India|All-rounder|U|30
UAL3|Tripuresh Singh|India|All-rounder|U|30
UAL3|Varun Bisht|India|All-rounder|U|30
UWK3|Abhishek Pathak|India|Wicketkeeper|U|30
UWK3|Aditya Raval|India|Wicketkeeper|U|30
UWK3|Ashish Siwach|India|Wicketkeeper|U|30
UWK3|Atish SR|India|Wicketkeeper|U|30
UWK3|Dinesh Bana|India|Wicketkeeper|U|30
UWK3|Hardik Tamore|India|Wicketkeeper|U|30
UWK3|Rituraj Sharma|India|Wicketkeeper|U|30
UWK3|Tushar Raheja|India|Wicketkeeper|U|30
UFA3|Jakeem Pollard|West Indies|Bowler|U|40
UFA3|KM Asif|India|Bowler|U|30
UFA3|Kuldip Yadav|India|Bowler|U|30
UFA3|Navpreet Singh|India|Bowler|U|30
UFA3|Pranav Ragavendra|India|Bowler|U|30
UFA3|Sahil Bhaskar|India|Bowler|U|30
UFA3|Sayan Ghosh|India|Bowler|U|30
UFA3|Tom Balkin|Australia|Bowler|U|30
USP3|Aniket Rahal|India|Bowler|U|30
USP3|Jassinder Singh|India|Bowler|U|30
USP3|Jikku Bright|India|Bowler|U|30
USP3|Jishan Adil|India|Bowler|U|30
USP3|Khairullah Nikmal|Afghanistan|Bowler|U|30
USP3|Mayur Patel|India|Bowler|U|30
USP3|Ramesh Kumar|India|Bowler|U|30
USP3|Tejpreet Singh|India|Bowler|U|30
AL4|Chris Green|Australia|All-rounder|C|75
AL4|Dunith Wellalage|Sri Lanka|All-rounder|C|100
AL4|Eathan Bosch|South Africa|All-rounder|C|75
AL4|Jason Smith|South Africa|All-rounder|C|75
AL4|Zak Foulkes|New Zealand|All-rounder|C|100
FA4|Billy Stanlake|Australia|Bowler|C|125
FA4|Dushmantha Chameera|Sri Lanka|Bowler|C|100
FA4|Kwena Maphaka|South Africa|Bowler|C|75
FA4|Lizaad Williams|South Africa|Bowler|C|75
FA4|Matthew Fisher|New Zealand|Bowler|C|100
UBA4|Aarya Desai|India|Batter|U|30
UBA4|Adarsh Singh|India|Batter|U|30
UBA4|Danish Malewar|India|Batter|U|30
UBA4|Parth Choudhary|India|Batter|U|30
UBA4|Rohan Kunnumal|India|Batter|U|30
UBA4|Sachin Yadav|India|Batter|U|30
UBA4|Salman Nizar|India|Batter|U|30
UBA4|Yajas Sharma|India|Batter|U|30
UAL4|Aman Bhadoria|India|All-rounder|U|30
UAL4|Arjun Azad|India|All-rounder|U|30
UAL4|Aryaman Singh|India|All-rounder|U|30
UAL4|Maxwell Swaminathan|India|All-rounder|U|30
UAL4|Pugazhendi Akash|India|All-rounder|U|30
UAL4|Ritik Tada|India|All-rounder|U|30
UAL4|Sunny Sandhu|India|All-rounder|U|30
UAL4|Yash Kadam|India|All-rounder|U|30
UFA4|Anshuman Hooda|India|Bowler|U|30
UFA4|Arbind Rai|India|Bowler|U|30
UFA4|Atif Mushtaq|India|Bowler|U|30
UFA4|Ishant Bhardwaj|India|Bowler|U|30
UFA4|JJ Basson|South Africa|Bowler|U|30
UFA4|Rakshan Readdi|India|Bowler|U|30
UFA4|Vidwath Kaverappa|India|Bowler|U|30
UFA4|Vijay Kumar|India|Bowler|U|30
FA5|Blair Tickner|New Zealand|Bowler|C|100
FA5|Jayden Seales|West Indies|Bowler|C|150
FA5|Matthew Potts|England|Bowler|C|75
FA5|Reece Topley|England|Bowler|C|75
FA5|Richard Gleeson|England|Bowler|C|150
UBA5|Anirudh Singh|India|Batter|U|30
UBA5|Anmol Sharma|India|Batter|U|30
UBA5|Matthew de Villiers|South Africa|Batter|U|30
UBA5|Musaif Ajaz|India|Batter|U|30
UBA5|Rahul Raj Namala|India|Batter|U|30
UAL5|Atharva Ankolekar|India|All-rounder|U|30
UAL5|Daksh Kamra|India|All-rounder|U|30
UAL5|Dev Lakra|India|All-rounder|U|30
UAL5|Eden Apple Tom|India|All-rounder|U|30
UAL5|Jordan Thompson|England|All-rounder|U|50
UAL5|Madhav Singh Pathania|India|All-rounder|U|30
UAL5|Sairaj Patil|India|All-rounder|U|30
UAL5|Swapnil Singh|India|All-rounder|U|30
UFA5|Divansh Rawat|India|Bowler|U|50
UFA5|Ganesh Suthar|India|Bowler|U|30
UFA5|Jitender Rana|India|Bowler|U|30
UFA5|Lalit Yadav|India|Bowler|U|30
UFA5|Manit Jasrotia|India|Bowler|U|30
UFA5|Parush Mandal|India|Bowler|U|30
UBA6|Dheeraj Kumar|India|Batter|U|30
UBA6|S Sooraj Varma|India|Batter|U|30
UBA6|Shubham Khajuria|India|Batter|U|30
UBA6|Sumeir Zaveri|India|Batter|U|30
UBA6|Yash Bhatia|India|Batter|U|30
UAL6|Aman Khan|India|All-rounder|U|30
UAL6|Atit Sheth|India|All-rounder|U|30
UAL6|Chiragvir Dhindsa|India|All-rounder|U|30
UAL6|Hrithik Shokeen|India|All-rounder|U|30
UAL6|Mayank Rawat|India|All-rounder|U|30
UAL6|Praveen Dubey|India|All-rounder|U|30
UAL6|Tanush Kotian|India|All-rounder|U|30
UAL6|Yuvraj Chaudhary|India|All-rounder|U|30
UFA6|Ajay Yadav|India|Bowler|U|30
UFA6|Gideon Peters|South Africa|Bowler|U|30
UFA6|Harsh Tanna|India|Bowler|U|30
UFA6|Irfan Umair|India|Bowler|U|30
UFA6|Sayed Irfan Aftab|India|Bowler|U|30
UFA6|Sunil Kumar|India|Bowler|U|30
UAL7|Divyansh Joshi|India|All-rounder|U|30
UAL7|Kartik Siddhu|India|All-rounder|U|30
UAL7|R Rajkumar|India|All-rounder|U|30
UAL7|Rajandeep Singh|India|All-rounder|U|30
UAL7|Sammar Gajjar|India|All-rounder|U|30
UAL7|Shubhang Hegde|India|All-rounder|U|30
UAL7|Vanshaj Sharma|India|All-rounder|U|30
UAL7|Yash Dabas|India|All-rounder|U|30
UAL8|Amshi de Silva|USA|All-rounder|A|40
UAL8|Aryan Pandey|India|All-rounder|U|30
UAL8|Ashwanth Valthapa|India|All-rounder|U|30
UAL8|Harsh Tyagi|India|All-rounder|U|30
UAL8|Luckyraj Vaghela|India|All-rounder|U|30
UAL8|Mopada Ravikiran|India|All-rounder|U|30
UAL8|Rohit Kumar|India|All-rounder|U|30
UAL8|Yash Rathod|India|All-rounder|U|30
UAL9|Ankit Dabas|India|All-rounder|U|30
UAL9|Irfan ul-Haq|India|All-rounder|U|30
UAL9|Jitender Pal|India|All-rounder|U|30
UAL9|Jonty Sidhu|India|All-rounder|U|30
UAL9|Pavan Shankar|India|All-rounder|U|30
UAL9|Rohan Rana|India|All-rounder|U|30
UAL9|Siddhant Bansal|India|All-rounder|U|30
UAL9|Sumit Sharma|India|All-rounder|U|30`;

  // Age as listed in the BCCI auction register (3 Dec 2026).
  const AGES = {
    "Daniel Sams": 34,
    "David Wiese": 41,
    "Matthew Forde": 24,
    "Mohammad Nabi": 42,
    "Nqobani Mokoena": 20,
    "Roston Chase": 35,
    "Adam Milne": 34,
    "Blessing Muzarabani": 30,
    "Dilshan Madushanka": 26,
    "Fazalhaq Farooqi": 26,
    "Gerald Coetzee": 26,
    "Ottneil Baartman": 34,
    "Umesh Yadav": 39,
    "Will O'Rourke": 25,
    "Bevon Jacobs": 24,
    "Daryl Mitchell": 35,
    "Jake Fraser-McGurk": 24,
    "Karun Nair": 35,
    "Pathum Nissanka": 28,
    "Shimron Hetmyer": 30,
    "Sineth Jayawardena": 22,
    "Ben Stokes": 35,
    "Deepak Hooda": 31,
    "Dian Forrester": 26,
    "Duan Jansen": 26,
    "Nathan Smith": 28,
    "Rachin Ravindra": 27,
    "Shamar Springer": 29,
    "Wanindu Hasaranga": 29,
    "Connor Esterhuizen": 25,
    "Kusal Mendis": 32,
    "Rahul Tripathi": 36,
    "Shai Hope": 33,
    "Akash Deep": 30,
    "Anrich Nortje": 33,
    "Avesh Khan": 30,
    "Deepak Chahar": 34,
    "Jaydev Unadkat": 35,
    "Matheesha Pathirana": 24,
    "Trent Boult": 37,
    "Tushar Deshpande": 31,
    "Allah Mohammad Ghazanfar": 21,
    "Arab Gul": 21,
    "Maheesh Theekshana": 26,
    "Mujeeb Ur Rahman": 26,
    "Himmat Singh": 30,
    "Mahipal Lomror": 27,
    "Nitish Rana": 33,
    "Pukhraj Mann": 25,
    "Sahil Parakh": 19,
    "Shahrukh Khan": 31,
    "Uday Saharan": 22,
    "Yash Dhull": 24,
    "Khilan Patel": 20,
    "Krish Bhagat": 22,
    "M Hemanth Reddy": 24,
    "Manvanth Kumar": 23,
    "Nehal Wadhera": 26,
    "Prashant Veer": 21,
    "Sukhdeep Singh Bajwa": 26,
    "Vikalp Tiwari": 17,
    "Abishek Porel": 24,
    "Bipin Saurabh": 27,
    "Mohammed Azharuddeen": 33,
    "Ravi Singh": 25,
    "SDNV Prasad": 23,
    "Siddharth Joon": 20,
    "Tejasvi Dahiya": 24,
    "Yash Dalal": 21,
    "Abhilash Shetty": 28,
    "Mohammed Izhar": 23,
    "Money Grewal": 26,
    "Naman Tiwari": 21,
    "Onkar Tarmale": 24,
    "Pratyush Kumar": 19,
    "Raj Limbani": 22,
    "Satyanarayana Raju": 27,
    "Badal Rawat": 18,
    "Balipaudi Yeswanth": 22,
    "Gurdeep Singh Sodhi": 26,
    "Kartik Chadha": 23,
    "Kumar Kartikeya": 29,
    "Mayank Markande": 29,
    "Satvik Deswal": 20,
    "Shivam Shukla": 31,
    "Dan Lawrence": 29,
    "James Coles": 22,
    "Keemo Paul": 29,
    "Michael Bracewell": 36,
    "Nikhil Chaudhary": 30,
    "Tom Curran": 32,
    "Wiaan Mulder": 29,
    "Will Sutherland": 27,
    "Kuldeep Sen": 30,
    "Mahli Beardman": 21,
    "Riley Meredith": 30,
    "Shamar Joseph": 27,
    "Shivam Mavi": 28,
    "Sonny Baker": 24,
    "Spencer Johnson": 31,
    "Umran Malik": 27,
    "Aaryavir Sehwag": 19,
    "Abhinav Manohar": 32,
    "Ashwin Hebbar": 31,
    "Atharva Taide": 26,
    "Balasubramaniam Sachin": 23,
    "Kodimela Himateja": 25,
    "Shikhar Mohan": 21,
    "Vihaan Malhotra": 20,
    "Emanjot Singh Chahal": 22,
    "Karan Lal": 26,
    "Mangesh Yadav": 24,
    "Md Kounain Quraishi": 24,
    "Nachiket Bhute": 27,
    "Samant Jakhar": 23,
    "Sanvir Singh": 30,
    "Yudhvir Singh": 29,
    "Andries Gous": 33,
    "Aryan Juyal": 25,
    "Harvansh Pangalia": 20,
    "Harvik Desai": 27,
    "Kunal Chandela": 32,
    "Kunal Singh Rathore": 24,
    "Robin Minz": 24,
    "Ruchit Ahir": 26,
    "Chetan Sakariya": 29,
    "Harsh Raj": 22,
    "Ishant Sharma": 38,
    "M Nidheesh": 35,
    "Rishabh Rajput": 22,
    "Safyan Patel": 28,
    "Simarjeet Singh": 29,
    "Vivek Shelar": 27,
    "Amit Kumar": 24,
    "Jhathavedh Subramanyan": 27,
    "Karthik B Nair": 30,
    "Mohit Rathee": 28,
    "Rahul Bhutra": 25,
    "Rohan Bhutra": 25,
    "Vignesh Puthur": 26,
    "Vishal Nishad": 22,
    "Ajay Mandal": 31,
    "Aman Mokhade": 26,
    "Ankit Kumar": 29,
    "Anmolpreet Singh": 29,
    "Jay Jain": 24,
    "Manan Vohra": 33,
    "Paul Walter": 32,
    "Rahul Kumar": 19,
    "Arjun Rajput": 19,
    "Ayush Vartak": 22,
    "Deepesh Devendran": 19,
    "Kartik Yadav": 20,
    "Mohit Ulva": 19,
    "R S Ambrish": 19,
    "Tripuresh Singh": 24,
    "Varun Bisht": 23,
    "Abhishek Pathak": 30,
    "Aditya Raval": 22,
    "Ashish Siwach": 20,
    "Atish SR": 22,
    "Dinesh Bana": 22,
    "Hardik Tamore": 29,
    "Rituraj Sharma": 24,
    "Tushar Raheja": 26,
    "Jakeem Pollard": 19,
    "KM Asif": 33,
    "Kuldip Yadav": 30,
    "Navpreet Singh": 25,
    "Pranav Ragavendra": 19,
    "Sahil Bhaskar": 22,
    "Sayan Ghosh": 34,
    "Tom Balkin": 23,
    "Aniket Rahal": 23,
    "Jassinder Singh": 30,
    "Jikku Bright": 30,
    "Jishan Adil": 26,
    "Khairullah Nikmal": 19,
    "Mayur Patel": 25,
    "Ramesh Kumar": 28,
    "Tejpreet Singh": 26,
    "Chris Green": 33,
    "Dunith Wellalage": 24,
    "Eathan Bosch": 28,
    "Jason Smith": 32,
    "Zak Foulkes": 24,
    "Billy Stanlake": 32,
    "Dushmantha Chameera": 35,
    "Kwena Maphaka": 20,
    "Lizaad Williams": 33,
    "Matthew Fisher": 27,
    "Aarya Desai": 23,
    "Adarsh Singh": 21,
    "Danish Malewar": 23,
    "Parth Choudhary": 22,
    "Rohan Kunnumal": 28,
    "Sachin Yadav": 22,
    "Salman Nizar": 29,
    "Yajas Sharma": 21,
    "Aman Bhadoria": 25,
    "Arjun Azad": 25,
    "Aryaman Singh": 24,
    "Maxwell Swaminathan": 28,
    "Pugazhendi Akash": 23,
    "Ritik Tada": 24,
    "Sunny Sandhu": 23,
    "Yash Kadam": 27,
    "Anshuman Hooda": 26,
    "Arbind Rai": 25,
    "Atif Mushtaq": 24,
    "Ishant Bhardwaj": 23,
    "JJ Basson": 18,
    "Rakshan Readdi": 26,
    "Vidwath Kaverappa": 28,
    "Vijay Kumar": 21,
    "Blair Tickner": 33,
    "Jayden Seales": 25,
    "Matthew Potts": 28,
    "Reece Topley": 33,
    "Richard Gleeson": 39,
    "Matthew de Villiers": 26,
    "Anirudh Singh": 24,
    "Anmol Sharma": 26,
    "Musaif Ajaz": 24,
    "Rahul Raj Namala": 26,
    "Atharva Ankolekar": 26,
    "Daksh Kamra": 24,
    "Dev Lakra": 24,
    "Eden Apple Tom": 21,
    "Jordan Thompson": 30,
    "Madhav Singh Pathania": 26,
    "Sairaj Patil": 30,
    "Swapnil Singh": 36,
    "Divansh Rawat": 21,
    "Ganesh Suthar": 23,
    "Jitender Rana": 28,
    "Lalit Yadav": 31,
    "Manit Jasrotia": 23,
    "Parush Mandal": 23,
    "Dheeraj Kumar": 27,
    "S Sooraj Varma": 24,
    "Shubham Khajuria": 31,
    "Sumeir Zaveri": 24,
    "Yash Bhatia": 22,
    "Aman Khan": 30,
    "Atit Sheth": 31,
    "Chiragvir Dhindsa": 26,
    "Hrithik Shokeen": 26,
    "Mayank Rawat": 27,
    "Praveen Dubey": 33,
    "Tanush Kotian": 28,
    "Yuvraj Chaudhary": 25,
    "Ajay Yadav": 26,
    "Gideon Peters": 27,
    "Harsh Tanna": 28,
    "Irfan Umair": 30,
    "Sayed Irfan Aftab": 23,
    "Sunil Kumar": 30,
    "Divyansh Joshi": 25,
    "Kartik Siddhu": 21,
    "R Rajkumar": 33,
    "Rajandeep Singh": 24,
    "Sammar Gajjar": 23,
    "Shubhang Hegde": 26,
    "Vanshaj Sharma": 23,
    "Yash Dabas": 22,
    "Amshi de Silva": 25,
    "Aryan Pandey": 23,
    "Ashwanth Valthapa": 25,
    "Harsh Tyagi": 27,
    "Luckyraj Vaghela": 24,
    "Mopada Ravikiran": 24,
    "Rohit Kumar": 25,
    "Yash Rathod": 26,
    "Ankit Dabas": 34,
    "Irfan ul-Haq": 30,
    "Jitender Pal": 27,
    "Jonty Sidhu": 29,
    "Pavan Shankar": 28,
    "Rohan Rana": 25,
    "Siddhant Bansal": 28,
    "Sumit Sharma": 26,
  };

  // Retained squads. Suffix * = overseas. Role codes: BAT WK AR PACE SPIN.
  const RETAINED = {
    CSK: 'Akeal Hosein*:SPIN,Anshul Kamboj:AR,Ayush Mhatre:BAT,Dewald Brevis*:BAT,Gurjapneet Singh:PACE,Jack Edwards*:AR,Jamie Overton*:AR,Kartik Sharma:WK,Liam Livingstone*:AR,Mukesh Choudhary:PACE,Noor Ahmad*:SPIN,Rahul Chahar:SPIN,Ramakrishna Ghosh:AR,Ruturaj Gaikwad:BAT,Sanju Samson:WK,Sarfaraz Khan:BAT,Shivam Dube:AR,Shreyas Gopal:SPIN,Urvil Patel:WK',
    DC: 'Ashutosh Sharma:BAT,Auqib Dar:PACE,Axar Patel:AR,David Miller*:BAT,KL Rahul:WK,Kyle Jamieson*:PACE,Lungisani Ngidi*:PACE,Madhav Tiwari:AR,Mukesh Kumar:PACE,Prithvi Shaw:BAT,Rishabh Pant:WK,Sameer Rizvi:BAT,Tripurana Vijay:SPIN,Tristan Stubbs*:WK,Vipraj Nigam:SPIN,Zeeshan Ansari:SPIN',
    GT: 'Anuj Rawat:WK,Ashok Sharma:PACE,Glenn Phillips*:AR,Gurnoor Singh Brar:PACE,Harshal Patel:PACE,Jason Holder*:AR,Jayant Yadav:SPIN,Jos Buttler*:WK,Kagiso Rabada*:PACE,Kumar Kushagra:WK,Manav Suthar:SPIN,Mohammad Siraj:PACE,Mohd. Arshad Khan:AR,Nishant Sindhu:AR,Prasidh Krishna:PACE,R. Sai Kishore:SPIN,Rahul Tewatia:AR,Rashid Khan*:SPIN,Sai Sudharsan:BAT,Shubman Gill:BAT,Tom Banton*:WK,Washington Sundar:AR',
    KKR: 'Angkrish Raghuvanshi:BAT,Anukul Roy:AR,Cameron Green*:AR,Finn Allen*:WK,Harshit Rana:PACE,Kartik Tyagi:PACE,Manish Pandey:BAT,Prashant Solanki:SPIN,Ramandeep Singh:AR,Rinku Singh:BAT,Rovman Powell*:BAT,Sarthak Ranjan:BAT,Saurabh Dubey:PACE,Sunil Narine*:AR,Tim Seifert*:WK,Vaibhav Arora:PACE,Varun Chakaravarthy:SPIN',
    LSG: 'Abdul Samad:BAT,Aiden Markram*:BAT,Akash Singh:PACE,Akshat Raghuwanshi:BAT,Arjun Tendulkar:AR,Arshin Kulkarni:AR,Ayush Badoni:BAT,Digvesh Rathi:SPIN,Josh Inglis*:WK,Kuldeep Yadav:SPIN,Mayank Yadav:PACE,Mitchell Marsh*:AR,Mohsin Khan:PACE,Mukul Choudhary:WK,Nicholas Pooran*:WK,Prince Yadav:PACE,Sam Curran*:AR,Shahbaz Ahmed:AR',
    MI: 'Arshdeep Singh:PACE,Ashwani Kumar:PACE,Corbin Bosch*:AR,Jasprit Bumrah:PACE,Mitchell Santner*:SPIN,Naman Dhir:AR,Quinton de Kock*:WK,Raghu Sharma:SPIN,Raj Angad Bawa:AR,Rohit Sharma:BAT,Ryan Rickelton*:WK,Shardul Thakur:AR,Sherfane Rutherford*:BAT,Suryakumar Yadav:BAT,Tilak Varma:BAT,Will Jacks*:AR',
    PBKS: 'Azmatullah Omarzai*:AR,Ben Dwarshuis*:PACE,Cooper Connolly*:AR,Hardik Pandya:AR,Harnoor Pannu:BAT,Harpreet Brar:SPIN,Marco Jansen*:AR,Marcus Stoinis*:AR,Musheer Khan:AR,Prabhsimran Singh:WK,Priyansh Arya:BAT,Shashank Singh:BAT,Shreyas Iyer:BAT,Suryansh Shedge:AR,Vishnu Vinod:WK,Vyshak Vijaykumar:PACE,Xavier Bartlett*:PACE,Yash Thakur:PACE,Yuzvendra Chahal:SPIN',
    RR: 'Aman Rao Perala:BAT,Brijesh Sharma:PACE,Dasun Shanaka*:AR,Dhruv Jurel:WK,Donovan Ferreira*:WK,Jofra Archer*:PACE,Lhuan-dre Pretorius*:WK,Manimaran Siddharth:SPIN,Mohammed Shami:PACE,Nandre Burger*:PACE,Ravi Bishnoi:SPIN,Ravindra Jadeja:AR,Riyan Parag:AR,Sandeep Sharma:PACE,Shubham Dubey:BAT,Sushant Mishra:PACE,Vaibhav Sooryavanshi:BAT,Yash Raj Punja:SPIN,Yashasvi Jaiswal:BAT',
    RCB: 'Abhinandan Singh:PACE,Bhuvneshwar Kumar:PACE,Devdutt Padikkal:BAT,Jacob Duffy*:PACE,Jitesh Sharma:WK,Jordan Cox*:WK,Josh Hazlewood*:PACE,Kanishk Chouhan:AR,Krunal Pandya:AR,Nuwan Thushara*:PACE,Phil Salt*:WK,Rajat Patidar:BAT,Rasikh Dar:PACE,Romario Shepherd*:AR,Suyash Sharma:SPIN,Tim David*:BAT,Venkatesh Iyer:AR,Vicky Ostwal:SPIN,Virat Kohli:BAT,Yash Dayal:PACE',
    SRH: 'Abhishek Sharma:AR,Aniket Verma:BAT,Brydon Carse*:PACE,Eshan Malinga*:PACE,Harsh Dubey:SPIN,Heinrich Klaasen*:WK,Ishan Kishan:WK,Khaleel Ahmed:PACE,Krains Fuletra:PACE,Nathan Ellis*:PACE,Nitish Kumar Reddy:AR,Pat Cummins*:PACE,Praful Hinge:PACE,Sakib Hussain:PACE,Salil Arora:WK,Shivang Kumar:SPIN,Smaran Ravichandran:BAT,T. Natarajan:PACE',
  };

  // Team colours are this project's own flat swatches, not official marks.
  const TEAMS = [
    { id: 'CSK', name: 'Chennai Super Kings', city: 'Chennai', color: '#f2c200', ink: '#1a1a1a', purse: 2805, slots: 6, osSlots: 2 },
    { id: 'DC', name: 'Delhi Capitals', city: 'Delhi', color: '#1f4fa8', ink: '#fff', purse: 3950, slots: 9, osSlots: 4 },
    { id: 'GT', name: 'Gujarat Titans', city: 'Ahmedabad', color: '#1c2a44', ink: '#fff', purse: 875, slots: 3, osSlots: 2 },
    { id: 'KKR', name: 'Kolkata Knight Riders', city: 'Kolkata', color: '#3b2470', ink: '#fff', purse: 4165, slots: 8, osSlots: 3 },
    { id: 'LSG', name: 'Lucknow Super Giants', city: 'Lucknow', color: '#0e7cc2', ink: '#fff', purse: 4745, slots: 7, osSlots: 3 },
    { id: 'MI', name: 'Mumbai Indians', city: 'Mumbai', color: '#0a5ec4', ink: '#fff', purse: 3260, slots: 9, osSlots: 2 },
    { id: 'PBKS', name: 'Punjab Kings', city: 'Mullanpur', color: '#d7262e', ink: '#fff', purse: 1860, slots: 6, osSlots: 2 },
    { id: 'RR', name: 'Rajasthan Royals', city: 'Jaipur', color: '#e5197e', ink: '#fff', purse: 2705, slots: 6, osSlots: 3 },
    { id: 'RCB', name: 'Royal Challengers Bengaluru', city: 'Bengaluru', color: '#9e1b20', ink: '#fff', purse: 1415, slots: 5, osSlots: 1 },
    { id: 'SRH', name: 'Sunrisers Hyderabad', city: 'Hyderabad', color: '#f06a1d', ink: '#fff', purse: 4015, slots: 7, osSlots: 3 },
  ];

  // Players the computer rates highly (drives demand). Purely this game's judgement.
  const MARQUEE = {
    'Ben Stokes': 92, 'Rachin Ravindra': 90, 'Wanindu Hasaranga': 88, 'Matheesha Pathirana': 90,
    'Trent Boult': 86, 'Daryl Mitchell': 84, 'Jake Fraser-McGurk': 82, 'Anrich Nortje': 80,
    'Shimron Hetmyer': 80, 'Shai Hope': 76, 'Deepak Chahar': 82, 'Avesh Khan': 80,
    'Allah Mohammad Ghazanfar': 84, 'Mujeeb Ur Rahman': 74, 'Maheesh Theekshana': 78,
    'Gerald Coetzee': 80, 'Fazalhaq Farooqi': 76, "Will O'Rourke": 79, 'Adam Milne': 70,
    'Michael Bracewell': 76, 'Wiaan Mulder': 76, 'Tom Curran': 72, 'Dan Lawrence': 68,
    'Mahli Beardman': 80, 'Spencer Johnson': 76, 'Sonny Baker': 74, 'Pathum Nissanka': 82,
    'Kusal Mendis': 74, 'Akash Deep': 74, 'Tushar Deshpande': 74, 'Jaydev Unadkat': 66,
    'Karun Nair': 68, 'Deepak Hooda': 60, 'Rahul Tripathi': 62, 'Kwena Maphaka': 76,
    'Nathan Smith': 70, 'Shamar Joseph': 76, 'Umran Malik': 64, 'Kuldeep Sen': 64,
    'Shivam Mavi': 62, 'Riley Meredith': 64, 'Keemo Paul': 62, 'Dunith Wellalage': 72,
    'Dushmantha Chameera': 70, 'Jayden Seales': 70, 'Nitish Rana': 72, 'Nehal Wadhera': 74,
    'Shahrukh Khan': 70, 'Abishek Porel': 72, 'Mahipal Lomror': 64, 'Ishant Sharma': 62,
    'Umesh Yadav': 60, 'Mohammad Nabi': 62, 'Mayank Markande': 62, 'Kumar Kartikeya': 60,
    'Chetan Sakariya': 60, 'Vignesh Puthur': 64, 'Aaryavir Sehwag': 62, 'Atharva Taide': 58,
    'Abhinav Manohar': 58, 'Robin Minz': 60, 'Harvik Desai': 56, 'Yudhvir Singh': 56,
    'Sanvir Singh': 56, 'Raj Limbani': 56, 'Uday Saharan': 56, 'Anmolpreet Singh': 56,
    'Duan Jansen': 66, 'Connor Esterhuizen': 60, 'Arab Gul': 60, 'Dilshan Madushanka': 66,
    'Blessing Muzarabani': 62, 'Ottneil Baartman': 64, 'Matthew Forde': 66, 'Daniel Sams': 62,
    'Roston Chase': 60, 'Will Sutherland': 58, 'James Coles': 64, 'Nikhil Chaudhary': 56,
    'Lizaad Williams': 60, 'Billy Stanlake': 56, 'Matthew Fisher': 58, 'Zak Foulkes': 60,
    'Richard Gleeson': 60, 'Reece Topley': 60, 'Blair Tickner': 56, 'Matthew Potts': 56,
    'Tanush Kotian': 58, 'Hrithik Shokeen': 54, 'Swapnil Singh': 54, 'Aman Khan': 54,
    'Lalit Yadav': 54, 'Vidwath Kaverappa': 56, 'Simarjeet Singh': 56, 'Arjun Azad': 52,
    'Bevon Jacobs': 66, 'Sineth Jayawardena': 54, 'Dian Forrester': 58, 'Shamar Springer': 58,
  };

  const ROLE_OF = (role, set) => {
    if (role === 'Batter') return 'BAT';
    if (role === 'Wicketkeeper') return 'WK';
    if (role === 'All-rounder') return 'AR';
    return /SP/.test(set) ? 'SPIN' : 'PACE';
  };

  // Deterministic hash → 0..1, so the computer behaves the same for a given seed.
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 100000) / 100000;
  }

  const setOrder = [];
  const players = REGISTER.trim().split('\n').map((line, i) => {
    const [set, name, country, role, cap, price] = line.split('|');
    if (!setOrder.includes(set)) setOrder.push(set);
    const base = Number(price);
    const overseas = country !== 'India';
    let rating = MARQUEE[name];
    if (rating == null) {
      // Unlisted players: rating from base price and capped status, with a seeded wobble.
      const floor = cap === 'C' ? 50 : 30;
      const spread = cap === 'C' ? 18 : 22;
      rating = Math.round(floor + Math.min(base, 200) / 20 + hash(name) * spread);
    }
    return {
      id: 'p' + (i + 1),
      sr: i + 1,
      set,
      setNo: 0,
      name,
      country,
      role: ROLE_OF(role, set),
      roleLabel: role,
      cap, // C capped, U uncapped, A associate
      base,
      overseas,
      rating,
      age: AGES[name] || null,
    };
  });
  players.forEach(p => { p.setNo = setOrder.indexOf(p.set) + 1; });

  const retained = {};
  for (const [team, list] of Object.entries(RETAINED)) {
    retained[team] = list.split(',').map(entry => {
      const [rawName, role] = entry.split(':');
      const overseas = rawName.endsWith('*');
      return { name: rawName.replace('*', ''), role, overseas, retained: true };
    });
  }

  window.IPL_DATA = { teams: TEAMS, players, retained, sets: setOrder, hash };
})();
